import { app } from 'electron';
import { PetWindow } from './windows/pet-window';
import { getStore } from './store';
import { registerIpcHandlers } from './ipc-handlers';
import { setAutoStart } from './autostart';
import { createTray, destroyTray } from './tray';

let petWindow: PetWindow | null = null;

// Log unhandled errors
process.on('unhandledRejection', (reason) => {
  console.error('[FATAL] Unhandled rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught exception:', err);
});

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (petWindow) {
    petWindow.show();
    petWindow.focus();
  }
});

app.whenReady().then(() => {
  try {
    const store = getStore();

    // Create the pet window
    petWindow = new PetWindow();
    console.log('[Main] Pet window created');

    // Create system tray
    createTray(petWindow);
    console.log('[Main] Tray created');

    // Register all IPC handlers
    registerIpcHandlers(petWindow);
    console.log('[Main] IPC handlers registered');

    // Apply auto-start setting
    const autoStart = store.get('autoStart', false);
    if (autoStart) {
      setAutoStart(true);
    }

    // Handle --hidden flag (start minimized to tray)
    const isHidden = process.argv.includes('--hidden');
    if (isHidden) {
      petWindow.hide();
    }
  } catch (err) {
    console.error('[Main] Error during startup:', err);
  }
});

// On Windows, keep running when all windows are closed (tray-only mode)
app.on('window-all-closed', () => {
  // Don't quit — we live in the tray
});

app.on('before-quit', () => {
  // Destroy tray before quitting
  destroyTray();
  // Save position before quitting
  if (petWindow) {
    petWindow.savePosition();
  }
});

// Prevent app from quitting when last window closes
app.on('activate', () => {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.show();
  }
});
