import { ipcMain, Menu, BrowserWindow, app, dialog } from 'electron';
import type { PetWindow } from './windows/pet-window';
import { ChatPanelWindow } from './windows/chat-panel';
import { getStore } from './store';
import { setAutoStart } from './autostart';
import { createProvider } from './ai/provider-registry';
import { openSettingsWindow, closeSettingsWindow } from './windows/settings-window';
import type { ChatMessage, AIConfig } from './ai/types';

function genConfigId(): string {
  return 'cfg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}

// Notify every window (the chat panel listens) that the AI config list changed
// so open windows can refresh their dropdowns without being reopened.
function broadcastConfigsChanged(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('ai-configs-changed');
  }
}

let chatPanel: ChatPanelWindow | null = null;

// Tracks the in-flight streaming request so it can be cancelled.
let currentChatAbort: AbortController | null = null;

export function registerIpcHandlers(petWindow: PetWindow): void {
  const store = getStore();

  // --- Pet Window ---

  // Drag support: fire-and-forget for performance
  ipcMain.on('move-pet-window', (_event, deltaX: number, deltaY: number) => {
    petWindow.moveBy(deltaX, deltaY);
  });

  ipcMain.on('set-pet-mouse-ignore', (_event, ignore: boolean) => {
    petWindow.setMouseIgnore(ignore);
  });

  ipcMain.handle('open-chat-panel', () => {
    if (!chatPanel || chatPanel.isDestroyed()) {
      chatPanel = new ChatPanelWindow();
    }
    const petBounds = petWindow.getBounds();
    chatPanel.open(petBounds);

    // Track pet movement to sync chat panel position
    petWindow.getWebContents().send('chat-panel-opened');
  });

  ipcMain.handle('close-chat-panel', () => {
    if (chatPanel && !chatPanel.isDestroyed()) {
      chatPanel.close();
    }
  });

  ipcMain.handle('save-position', (_event, x: number, y: number) => {
    store.set('petPosition', { x, y });
  });

  ipcMain.handle('show-pet-context-menu', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;

    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: '聊天',
        click: () => {
          if (!chatPanel || chatPanel.isDestroyed()) {
            chatPanel = new ChatPanelWindow();
          }
          chatPanel.open(petWindow.getBounds());
        },
      },
      { type: 'separator' },
      {
        label: '设置',
        click: () => {
          openSettingsWindow();
        },
      },
      {
        label: '关于',
        click: () => {
          dialog.showMessageBox(win, {
            type: 'info',
            title: '关于 Desktop Pet',
            message: '桌面宠物挂件 v1.0.0\n一个可爱的桌面 AI 聊天伴侣',
          });
        },
      },
      { type: 'separator' },
      {
        label: '隐藏宠物',
        click: () => petWindow.hide(),
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          petWindow.savePosition();
          app.quit();
        },
      },
    ];

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: win });
  });

  // --- Settings ---

  ipcMain.handle('get-settings', () => {
    return {
      petCharacter: store.get('petCharacter'),
      petScale: store.get('petScale'),
      activeProvider: store.get('activeProvider'),
      autoHideChat: store.get('autoHideChat'),
      chatFontSize: store.get('chatFontSize'),
      autoStart: store.get('autoStart'),
      startMinimized: store.get('startMinimized'),
      theme: store.get('theme'),
    };
  });

  ipcMain.handle('update-settings', (_event, partial: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(partial)) {
      (store as any).set(key, value);
    }

    // Handle auto-start specifically
    if ('autoStart' in partial) {
      setAutoStart(partial.autoStart as boolean);
    }
  });

  // --- AI Configs (named, user-defined) ---

  ipcMain.handle('get-ai-configs', () => {
    return {
      configs: (store.get('aiConfigs') as AIConfig[]) ?? [],
      activeConfigId: store.get('activeConfigId') as string,
    };
  });

  ipcMain.handle('add-ai-config', () => {
    const configs = ((store.get('aiConfigs') as AIConfig[]) ?? []).slice();
    const fresh: AIConfig = {
      id: genConfigId(),
      name: '新配置',
      format: 'openai',
      baseUrl: '',
      apiKey: '',
      authHeader: 'Authorization',
      model: '',
    };
    configs.push(fresh);
    store.set('aiConfigs', configs);
    // Newly added config becomes active so the user can start filling it in.
    store.set('activeConfigId', fresh.id);
    broadcastConfigsChanged();
    return fresh;
  });

  ipcMain.handle('update-ai-config', (_event, id: string, partial: Partial<AIConfig>) => {
    const configs = ((store.get('aiConfigs') as AIConfig[]) ?? []).map((c) =>
      c.id === id ? { ...c, ...partial, id: c.id } : c
    );
    store.set('aiConfigs', configs);
    broadcastConfigsChanged();
  });

  ipcMain.handle('delete-ai-config', (_event, id: string) => {
    const configs = ((store.get('aiConfigs') as AIConfig[]) ?? []).filter((c) => c.id !== id);
    store.set('aiConfigs', configs);
    // If the active config was removed, fall back to the first remaining one.
    if (store.get('activeConfigId') === id) {
      store.set('activeConfigId', configs[0]?.id ?? '');
    }
    broadcastConfigsChanged();
    return { configs, activeConfigId: store.get('activeConfigId') as string };
  });

  ipcMain.handle('set-active-config', (_event, id: string) => {
    store.set('activeConfigId', id);
    broadcastConfigsChanged();
  });

  // --- Settings Window ---

  ipcMain.handle('open-settings', () => {
    openSettingsWindow();
  });

  ipcMain.handle('close-settings', () => {
    closeSettingsWindow();
  });

  // Fully quit the app (saves pet position, destroys tray via before-quit).
  ipcMain.handle('quit-app', () => {
    petWindow.savePosition();
    app.quit();
  });

  // --- Chat ---

  ipcMain.handle('get-pet-position', () => {
    return petWindow.getBounds();
  });

  // Chat streaming: forward provider output to the renderer over
  // chat-stream-chunk / -done / -error channels.
  ipcMain.handle('chat-send', async (event, messages: ChatMessage[]) => {
    const sender = event.sender;
    const configs = (store.get('aiConfigs') as AIConfig[]) ?? [];
    const activeId = store.get('activeConfigId') as string;
    const config = configs.find((c) => c.id === activeId) ?? configs[0];

    const { provider, error } = createProvider(config);
    if (!provider) {
      if (!sender.isDestroyed()) sender.send('chat-stream-error', error ?? '无法创建提供者');
      return { error };
    }

    // Cancel any previous in-flight request before starting a new one.
    if (currentChatAbort) currentChatAbort.abort();
    currentChatAbort = new AbortController();
    const signal = currentChatAbort.signal;

    await provider.streamChat(messages, signal, {
      onChunk: (text) => {
        if (!sender.isDestroyed()) sender.send('chat-stream-chunk', text);
      },
      onDone: () => {
        if (!sender.isDestroyed()) sender.send('chat-stream-done');
        if (currentChatAbort?.signal === signal) currentChatAbort = null;
      },
      onError: (message) => {
        if (!sender.isDestroyed()) sender.send('chat-stream-error', message);
        if (currentChatAbort?.signal === signal) currentChatAbort = null;
      },
    });

    return {};
  });

  ipcMain.handle('chat-stop', () => {
    if (currentChatAbort) {
      currentChatAbort.abort();
      currentChatAbort = null;
    }
  });
}