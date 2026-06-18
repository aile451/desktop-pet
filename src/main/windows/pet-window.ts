import { BrowserWindow } from 'electron';
import path from 'path';
import { getStore } from '../store';
import { PositionManager } from '../position-manager';

const PET_WIDTH = 140;
const PET_HEIGHT = 180;

export class PetWindow {
  private win: BrowserWindow;
  private positionManager: PositionManager;

  constructor() {
    const store = getStore();
    this.positionManager = new PositionManager(store as any);

    const savedPos = this.positionManager.load();
    // __dirname = dist/main/windows/ → ../../ → dist/
    const preloadPath = path.join(__dirname, '../../preload/pet-preload.js');

    this.win = new BrowserWindow({
      width: PET_WIDTH,
      height: PET_HEIGHT,
      x: savedPos.x,
      y: savedPos.y,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      resizable: false,
      skipTaskbar: true,
      hasShadow: false,
      webPreferences: {
        preload: preloadPath,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    // Error monitoring
    this.win.webContents.on('did-fail-load', (_e, code, desc, url) => {
      console.error(`[PetWindow] Load failed: ${code} - ${desc} (${url})`);
    });

    // Click-through on transparent areas, clickable only on the character
    this.win.setIgnoreMouseEvents(true, { forward: true });

    this.loadContent();

    // Save position after dragging
    this.win.on('moved', () => {
      this.positionManager.save(this.getBounds());
      this.win.webContents.send('pet-moved', this.getBounds());
    });

    // Re-validate mouse events after show
    this.win.on('show', () => {
      this.win.setIgnoreMouseEvents(true, { forward: true });
    });
  }

  private async loadContent(): Promise<void> {
    try {
      const filePath = path.join(__dirname, '../../renderer/pet/index.html');
      await this.win.loadFile(filePath);
    } catch (err) {
      console.error('[PetWindow] Failed to load content:', err);
    }
  }

  getBounds(): { x: number; y: number; width: number; height: number } {
    return this.win.getBounds();
  }

  getPosition(): { x: number; y: number } {
    const [x, y] = this.win.getPosition();
    return { x, y };
  }

  moveBy(dx: number, dy: number): void {
    const [x, y] = this.win.getPosition();
    this.win.setPosition(x + dx, y + dy);
  }

  setMouseIgnore(ignore: boolean): void {
    this.win.setIgnoreMouseEvents(ignore, { forward: true });
  }

  getBrowserWindow(): BrowserWindow {
    return this.win;
  }

  getWebContents(): Electron.WebContents {
    return this.win.webContents;
  }

  show(): void {
    this.win.show();
  }

  hide(): void {
    this.win.hide();
  }

  focus(): void {
    this.win.focus();
  }

  isDestroyed(): boolean {
    return this.win.isDestroyed();
  }

  isVisible(): boolean {
    return this.win.isVisible();
  }

  savePosition(): void {
    this.positionManager.save(this.getBounds());
  }
}
