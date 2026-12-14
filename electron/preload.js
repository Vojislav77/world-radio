const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('worldRadioApi', {
  isElectron: true,
  setThemeBackground: (theme) => ipcRenderer.invoke('window:setThemeBackground', theme),
});
