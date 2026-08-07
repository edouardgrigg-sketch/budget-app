import { spawnSync } from 'node:child_process';
import { cp, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const appRoot = path.join(root, 'budget-pwa');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const result = spawnSync(npmCommand, ['run', 'build'], {
  cwd: appRoot,
  stdio: 'inherit',
  env: process.env,
});

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(`Wealth Command sub-build failed with exit code ${result.status}`);
}

const source = path.join(appRoot, 'dist');
const destination = path.join(root, 'dist');

await rm(destination, { recursive: true, force: true });
await cp(source, destination, { recursive: true });

for (const file of [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'sw-policy.js',
  'src/data-boundary.js',
  'src/core.js',
  'src/runtime.js',
]) {
  await stat(path.join(destination, file));
}

console.log('Root Vercel build complete: dist/ is ready for deployment.');
