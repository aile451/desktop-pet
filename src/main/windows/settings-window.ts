import { BrowserWindow } from 'electron';
import path from 'path';

const SETTINGS_WIDTH = 480;
const SETTINGS_HEIGHT = 600;

let settingsWin: BrowserWindow | null = null;

function createWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, '../../preload/settings-preload.js');

  const win = new BrowserWindow({
    width: SETTINGS_WIDTH,
    height: SETTINGS_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    center: true,
    hasShadow: true,
    webPreferences: {
      preload: preloadPath,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const filePath = path.join(__dirname, '../../renderer/settings/index.html');
  win.loadFile(filePath);

  win.on('closed', () => {
    settingsWin = null;
  });

  return win;
}

export function openSettingsWindow(): void {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = createWindow();
  settingsWin.show();
  settingsWin.focus();
}

export function closeSettingsWindow(): void {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.close();
  }
  settingsWin = null;
}
