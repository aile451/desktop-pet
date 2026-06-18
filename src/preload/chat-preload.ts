import { contextBridge, ipcRenderer } from 'electron';

// Chat panel preload - exposes IPC for chat interactions
contextBridge.exposeInMainWorld('chatAPI', {
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings: Record<string, unknown>) => ipcRenderer.invoke('update-settings', settings),

  // AI configs (named, user-defined)
  getAIConfigs: () => ipcRenderer.invoke('get-ai-configs'),
  setActiveConfig: (id: string) => ipcRenderer.invoke('set-active-config', id),
  openSettings: () => ipcRenderer.invoke('open-settings'),

  // Chat
  sendMessage: (messages: Array<{ role: string; content: string; images?: string[] }>) => ipcRenderer.invoke('chat-send', messages),
  stopChat: () => ipcRenderer.invoke('chat-stop'),

  // Streaming events
  onStreamChunk: (callback: (chunk: string) => void) => {
    ipcRenderer.on('chat-stream-chunk', (_event, chunk) => callback(chunk));
  },
  onStreamDone: (callback: () => void) => {
    ipcRenderer.on('chat-stream-done', () => callback());
  },
  onStreamError: (callback: (error: string) => void) => {
    ipcRenderer.on('chat-stream-error', (_event, error) => callback(error));
  },

  // Fired when AI configs change in the settings window — the chat panel
  // re-fetches the list so its dropdown stays in sync.
  onConfigsChanged: (callback: () => void) => {
    ipcRenderer.on('ai-configs-changed', () => callback());
  },

  // Remove listeners
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
});

console.log('Chat preload loaded');