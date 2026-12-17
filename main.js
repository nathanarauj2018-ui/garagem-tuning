const { app, BrowserWindow, protocol, net, shell, ipcMain } = require('electron');
const updater = require('./updater');
const path = require('path');
const { pathToFileURL } = require('url');

// The app's own files are served from app://garagem/ so the page, its 3D model and
// localStorage work the same way they do in the browser.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

const ROOT = path.join(__dirname, 'conteudo');
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#121417',
    title: 'Garagem Tuning',
    icon: path.join(ROOT, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.js') }
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Store links (Mercado Livre, Shopee...) and credits open in the user's normal browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.loadURL('app://garagem/index.html');
  mainWindow.on('closed', () => { mainWindow = null; });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const { pathname } = new URL(request.url);
      const rel = path.normalize(decodeURIComponent(pathname)).replace(/^[\\/]+/, '');
      if (rel.startsWith('..')) return new Response('Not found', { status: 404 });
      const file = updater.resolveFile(rel);
      return net.fetch(pathToFileURL(file).toString());
    });
    ipcMain.handle('app-version', () => updater.version());
    ipcMain.handle('update-check', () => updater.check());
    ipcMain.handle('update-download', (e) => updater.downloadAndInstall((p) => { if (!e.sender.isDestroyed()) e.sender.send('update-progress', p); }));
    ipcMain.handle('update-open-page', () => updater.openPage());
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
