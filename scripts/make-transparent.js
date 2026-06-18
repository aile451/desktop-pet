// One-off: convert the white-background bear PNGs to transparent.
// Edge flood-fill removes the surrounding white only (interior white like the
// laptop keyboard is enclosed by dark outlines and is preserved), then a feather
// pass softens the anti-aliased ring so no white halo remains.
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const DIR = path.join(__dirname, '..', 'src', 'renderer', 'pet');
const FILES = ['pet-type-a.png', 'pet-type-b.png', 'pet-blink.png'];

// A pixel counts as background if it's near-white.
const BG_MIN = 236;   // min channel >= this => treat as floodable white
const FEATHER_MIN = 200; // kept pixels lighter than this near an edge get partial alpha

function process(file) {
  const buf = fs.readFileSync(path.join(DIR, file));
  const png = PNG.sync.read(buf); // gives RGBA regardless of source
  const { width: w, height: h, data } = png;
  const idx = (x, y) => (y * w + x) * 4;
  const isWhite = (x, y) => {
    const i = idx(x, y);
    return Math.min(data[i], data[i + 1], data[i + 2]) >= BG_MIN;
  };

  // Flood fill from all border pixels.
  const removed = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, 0, x, h - 1); }
  for (let y = 0; y < h; y++) { stack.push(0, y, w - 1, y); }
  while (stack.length) {
    const y = stack.pop(), x = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (removed[p]) continue;
    if (!isWhite(x, y)) continue;
    removed[p] = 1;
    data[idx(x, y) + 3] = 0;
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  // Feather: kept pixels adjacent to a removed pixel that are still light get
  // alpha scaled by how dark they are (whiter => more transparent).
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (removed[p]) continue;
      const i = idx(x, y);
      const m = Math.min(data[i], data[i + 1], data[i + 2]);
      if (m < FEATHER_MIN) continue; // clearly colored, leave opaque
      let touchesRemoved = false;
      for (let dy = -1; dy <= 1 && !touchesRemoved; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          if (removed[ny * w + nx]) { touchesRemoved = true; break; }
        }
      if (!touchesRemoved) continue;
      // m in [FEATHER_MIN, BG_MIN): map to alpha [255..0]
      const t = (m - FEATHER_MIN) / (BG_MIN - FEATHER_MIN);
      data[i + 3] = Math.round(255 * (1 - Math.min(1, Math.max(0, t))));
    }
  }

  fs.writeFileSync(path.join(DIR, file), PNG.sync.write(png));
  const cleared = removed.reduce((a, b) => a + b, 0);
  console.log(`${file}: removed ${cleared} bg px (${((cleared / (w * h)) * 100).toFixed(1)}%)`);
}

FILES.forEach(process);
console.log('done');
