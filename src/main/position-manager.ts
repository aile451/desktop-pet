import { screen } from 'electron';
import type Store from 'electron-store';

interface PetPosition {
  x: number;
  y: number;
}

export class PositionManager {
  constructor(private store: Store<Record<string, unknown>>) {}

  save(bounds: { x: number; y: number }): void {
    this.store.set('petPosition', { x: bounds.x, y: bounds.y });
  }

  load(): PetPosition {
    const saved = this.store.get('petPosition') as PetPosition | undefined;

    if (saved && this.isPositionValid(saved)) {
      return saved;
    }

    return this.getDefaultPosition();
  }

  private isPositionValid(pos: PetPosition): boolean {
    if (pos.x === 0 && pos.y === 0) return false; // default unset value
    const displays = screen.getAllDisplays();
    return displays.some(d => {
      const { x, y, width, height } = d.bounds;
      return (
        pos.x >= x &&
        pos.y >= y &&
        pos.x <= x + width - 64 &&
        pos.y <= y + height - 64
      );
    });
  }

  private getDefaultPosition(): PetPosition {
    const primary = screen.getPrimaryDisplay();
    const { x, y, width, height } = primary.workArea;
    return {
      x: x + width - 200,   // Near bottom-right corner
      y: y + height - 300,
    };
  }
}