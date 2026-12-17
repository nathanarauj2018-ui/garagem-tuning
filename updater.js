// Garagem Tuning updates: downloads only the app files that changed, straight from the GitHub repository
// (folder conteudo/ with a manifest.json listing each file's size and sha256), and reloads the window.
const { app, net, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const pkg = require('./package.json');
const REPO = process.env.GT_UPDATE_REPO || pkg.updateRepo || '';
const RAW = process.env.GT_UPDATE_RAW || `https://raw.githubusercontent.com/${REPO}/main/conteudo`;
const BUNDLED = path.join(__dirname, 'conteudo');
const OVER = () => path.join(app.getPath('userData'), 'conteudo');

const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
function newer(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

const bundled = readJSON(path.join(BUNDLED, 'manifest.json')) || { version: pkg.version, files: [] };
let overCache;
function over() { // downloaded content, used only when it is newer than what the installer brought
  if (overCache === undefined) { const m = readJSON(path.join(OVER(), 'manifest.json')); overCache = m && newer(m.version, bundled.version) ? m : null; }
  return overCache;
}
const current = () => over() || bundled;

// file to serve for app://garagem/<rel>
function resolveFile(rel) {
  if (over()) { const f = path.join(OVER(), rel); if (f.startsWith(OVER()) && fs.existsSync(f)) return f; }
  return path.join(BUNDLED, rel);
}

let latest = null;
async function getJSON(url) {
  const res = await net.fetch(url + '?t=' + Date.now(), { headers: { 'User-Agent': 'GaragemTuning-Updater', 'Cache-Control': 'no-cache' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('o servidor respondeu ' + res.status);
  return res.json();
}

async function check() {
  if (!REPO && !process.env.GT_UPDATE_RAW) return { update: false, configured: false, current: current().version };
  const remote = await getJSON(RAW + '/manifest.json');
  const cur = current();
  if (!remote || !newer(remote.version, cur.version)) return { update: false, configured: true, current: cur.version };
  if (remote.shell && newer(remote.shell, pkg.version)) { // needs a new installer (rare: new Electron or new window features)
    latest = null;
    return { update: true, installer: true, configured: true, current: cur.version, version: remote.version, notes: remote.notes || '' };
  }
  const have = new Map(cur.files.map((f) => [f.path, f.sha256]));
  const todo = remote.files.filter((f) => have.get(f.path) !== f.sha256);
  latest = { remote, todo };
  return { update: true, configured: true, current: cur.version, version: remote.version, notes: remote.notes || '', size: todo.reduce((a, f) => a + f.size, 0) };
}

async function download(url, file, onBytes) {
  const res = await net.fetch(url, { headers: { 'User-Agent': 'GaragemTuning-Updater', 'Cache-Control': 'no-cache' } });
  if (!res.ok || !res.body) throw new Error('download falhou (' + res.status + ')');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const out = fs.createWriteStream(file), hash = crypto.createHash('sha256'), reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const b = Buffer.from(value); hash.update(b); onBytes(b.length);
    if (!out.write(b)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r, j) => { out.end(r); out.on('error', j); });
  return hash.digest('hex');
}

async function downloadAndInstall(onProgress) {
  if (!latest) throw new Error('nenhuma atualização encontrada');
  const { remote, todo } = latest;
  const stage = OVER() + '-novo', total = todo.reduce((a, f) => a + f.size, 0);
  fs.rmSync(stage, { recursive: true, force: true });
  let got = 0, last = 0;
  for (const f of todo) {
    const sha = await download(RAW + '/' + f.path.split('/').map(encodeURIComponent).join('/'), path.join(stage, f.path), (n) => {
      got += n; const now = Date.now(); if (now - last > 200) { last = now; onProgress({ got, total }); }
    });
    if (sha !== f.sha256) throw new Error('o arquivo ' + f.path + ' chegou corrompido; tente de novo');
  }
  // keep files downloaded in earlier updates that did not change now
  if (over()) {
    const changed = new Set(todo.map((f) => f.path));
    for (const f of remote.files) {
      if (changed.has(f.path)) continue;
      const src = path.join(OVER(), f.path);
      if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(path.join(stage, f.path)), { recursive: true }); fs.copyFileSync(src, path.join(stage, f.path)); }
    }
  }
  fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(remote));
  const old = OVER() + '-antigo';
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(OVER())) fs.renameSync(OVER(), old);
  fs.renameSync(stage, OVER());
  fs.rmSync(old, { recursive: true, force: true });
  overCache = undefined; latest = null;
  onProgress({ got: total, total, done: true });
  return { reload: true, version: remote.version };
}

function openPage() { if (REPO) shell.openExternal(`https://github.com/${REPO}`); }

module.exports = { check, downloadAndInstall, openPage, resolveFile, version: () => current().version };
