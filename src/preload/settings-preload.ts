import { contextBridge, ipcRenderer } from 'electron';

// Settings window preload - exposes IPC for the settings UI
contextBridge.exposeInMainWorld('settingsAPI', {
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke('update-settings', settings),

  // AI configs (named, user-defined)
  getAIConfigs: () => ipcRenderer.invoke('get-ai-configs'),
  addAIConfig: () => ipcRenderer.invoke('add-ai-config'),
  updateAIConfig: (id: string, partial: Record<string, unknown>) =>
    ipcRenderer.invoke('update-ai-config', id, partial),
  deleteAIConfig: (id: string) => ipcRenderer.invoke('delete-ai-config', id),
  setActiveConfig: (id: string) => ipcRenderer.invoke('set-active-config', id),

  // Window
  closeWindow: () => ipcRenderer.invoke('close-settings'),
  quitApp: () => ipcRenderer.invoke('quit-app'),
});

console.log('Settings preload loaded');
