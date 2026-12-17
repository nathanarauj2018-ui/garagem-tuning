// Checks GitHub Releases for a newer Garagem Tuning, downloads the installer and runs it.
const { app, net, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const pkg = require('./package.json');
const REPO = process.env.GT_UPDATE_REPO || pkg.updateRepo || '';
const API = process.env.GT_UPDATE_API || 'https://api.github.com';

const VERSION = pkg.version;
let latest = null; // { version, notes, url, size, name, page }

function newer(a, b) { // true if version a > version b
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

async function check() {
  if (!REPO || REPO.includes('SEU-USUARIO')) return { update: false, configured: false, current: VERSION };
  const res = await net.fetch(`${API}/repos/${REPO}/releases/latest`, {
    headers: { 'User-Agent': 'GaragemTuning-Updater', Accept: 'application/vnd.github+json' }
  });
  if (res.status === 404) return { update: false, configured: true, current: VERSION };
  if (!res.ok) throw new Error('GitHub respondeu ' + res.status);
  const rel = await res.json();
  const asset = (rel.assets || []).find((a) => /\.exe$/i.test(a.name));
  const version = String(rel.tag_name || '').replace(/^v/i, '');
  if (!asset || !version || !newer(version, VERSION)) {
    return { update: false, configured: true, current: VERSION };
  }
  latest = { version, notes: String(rel.body || '').slice(0, 1500), url: asset.browser_download_url, size: asset.size, name: asset.name, page: rel.html_url };
  return { update: true, configured: true, current: VERSION, version, notes: latest.notes, size: asset.size };
}

async function downloadAndInstall(onProgress) {
  if (!latest) throw new Error('Nenhuma atualização encontrada.');
  const file = path.join(os.tmpdir(), `Garagem-Tuning-Setup-${latest.version}.exe`);
  const res = await net.fetch(latest.url, { headers: { 'User-Agent': 'GaragemTuning-Updater' } });
  if (!res.ok || !res.body) throw new Error('Download falhou (' + res.status + ')');
  const total = Number(res.headers.get('content-length')) || latest.size || 0;
  const out = fs.createWriteStream(file);
  const reader = res.body.getReader();
  let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
    const now = Date.now();
    if (now - last > 200) { last = now; onProgress({ got, total }); }
  }
  await new Promise((r, j) => { out.end(r); out.on('error', j); });
  onProgress({ got, total, done: true });
  if (latest.size && got !== latest.size) throw new Error('O arquivo baixado veio incompleto. Tente de novo.');
  if (process.env.GT_UPDATE_DRYRUN) { console.log('[updater] would run', file); return { file }; }
  // /S = silent install over the current version; the installer reopens the app when it finishes
  spawn(file, ['/S'], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 400);
  return { file };
}

function openPage() { if (latest && latest.page) shell.openExternal(latest.page); else if (REPO) shell.openExternal(`https://github.com/${REPO}/releases`); }

module.exports = { check, downloadAndInstall, openPage, VERSION };
