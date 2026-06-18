import { BrowserWindow, screen } from 'electron';
import path from 'path';

const CHAT_WIDTH = 360;
const CHAT_HEIGHT = 500;
const CHAT_GAP = 8;

export class ChatPanelWindow {
  private win: BrowserWindow | null = null;

  constructor() {
    this.createWindow();
  }

  private createWindow(): void {
    const preloadPath = path.join(__dirname, '../../preload/chat-preload.js');

    this.win = new BrowserWindow({
      width: CHAT_WIDTH,
      height: CHAT_HEIGHT,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      resizable: true,
      skipTaskbar: true,
      hasShadow: true,
      webPreferences: {
        preload: preloadPath,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.loadContent();

    // Close on blur (configurable via settings)
    this.win.on('blur', () => {
      if (this.win && !this.win.isDestroyed()) {
        const store = require('../store').getStore();
        if (store.get('autoHideChat')) {
          this.win.hide();
        }
      }
    });
  }

  private loadContent(): void {
    if (!this.win) return;

    const filePath = path.join(__dirname, '../../renderer/chat/index.html');
    this.win.loadFile(filePath);
  }

  open(petBounds: { x: number; y: number; width: number; height: number }): void {
    if (!this.win || this.win.isDestroyed()) {
      this.createWindow();
    }

    // Position below the pet, horizontally centered on it
    let x = petBounds.x + petBounds.width / 2 - CHAT_WIDTH / 2;
    let y = petBounds.y + petBounds.height + CHAT_GAP;

    // Clamp to the work area of the display containing the pet
    const wa = screen.getDisplayMatching(petBounds).workArea;
    if (x + CHAT_WIDTH > wa.x + wa.width) x = wa.x + wa.width - CHAT_WIDTH;
    if (x < wa.x) x = wa.x;
    // Not enough room below → flip above the pet
    if (y + CHAT_HEIGHT > wa.y + wa.height) {
      y = petBounds.y - CHAT_HEIGHT - CHAT_GAP;
    }
    if (y < wa.y) y = wa.y;

    this.win!.setPosition(Math.round(x), Math.round(y));
    this.win!.show();
    this.win!.focus();
  }

  close(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.hide();
    }
  }

  isDestroyed(): boolean {
    return !this.win || this.win.isDestroyed();
  }
}