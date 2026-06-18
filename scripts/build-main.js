const { execSync } = require('child_process');

// Use tsc for main-process compilation (no bundling)
// Each file is compiled independently, preserving require() chains
try {
  execSync('npx tsc -p tsconfig.main.json', {
    cwd: __dirname + '/..',
    stdio: 'inherit',
  });
  console.log('[build-main] done');
} catch {
  process.exit(1);
}
