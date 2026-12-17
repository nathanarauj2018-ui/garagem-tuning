// Gives the page a small, safe bridge to the desktop app (version and updates only).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  version: () => ipcRenderer.invoke('app-version'),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  downloadAndInstall: () => ipcRenderer.invoke('update-download'),
  onProgress: (cb) => ipcRenderer.on('update-progress', (_e, p) => cb(p)),
  openReleases: () => ipcRenderer.invoke('update-open-page')
});
