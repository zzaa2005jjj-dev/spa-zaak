const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  printDocument: (type, data) => ipcRenderer.invoke('print-document', { type, data })
});
