const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

const preloadDir = path.resolve(__dirname, '../src/preload');
const outDir = path.resolve(__dirname, '../dist/preload');

// Ensure output directory exists
fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(preloadDir).filter(f => f.endsWith('.ts'));

Promise.all(
  files.map(file =>
    esbuild.build({
      entryPoints: [path.join(preloadDir, file)],
      bundle: true,
      platform: 'node',
      target: 'node18',
      outfile: path.join(outDir, file.replace('.ts', '.js')),
      external: ['electron'],
      sourcemap: true,
      format: 'cjs',
      minify: false,
    })
  )
).catch(() => process.exit(1));