import { contextBridge, ipcRenderer } from 'electron';

// Pet window preload - exposes IPC for pet window interactions
contextBridge.exposeInMainWorld('petAPI', {
  // Position
  savePosition: (x: number, y: number) => ipcRenderer.invoke('save-position', x, y),
  getPetPosition: () => ipcRenderer.invoke('get-pet-position'),

  // Drag: move window by delta (fire-and-forget for performance)
  moveWindow: (dx: number, dy: number) => ipcRenderer.send('move-pet-window', dx, dy),
  // Drag: toggle mouse ignore during drag for smooth tracking
  setMouseIgnore: (ignore: boolean) => ipcRenderer.send('set-pet-mouse-ignore', ignore),

  // Context menu
  showContextMenu: () => ipcRenderer.invoke('show-pet-context-menu'),

  // Chat panel
  openChatPanel: () => ipcRenderer.invoke('open-chat-panel'),
  closeChatPanel: () => ipcRenderer.invoke('close-chat-panel'),

  // Events from main
  onChatPanelOpened: (callback: () => void) => {
    ipcRenderer.on('chat-panel-opened', () => callback());
  },
  onPetMoved: (callback: (bounds: { x: number; y: number; width: number; height: number }) => void) => {
    ipcRenderer.on('pet-moved', (_event, bounds) => callback(bounds));
  },

  // Tray-driven state override (null = follow the clock)
  onStateOverride: (callback: (state: string | null) => void) => {
    ipcRenderer.on('pet-state-override', (_event, state) => callback(state));
  },
});

console.log('Pet preload loaded');