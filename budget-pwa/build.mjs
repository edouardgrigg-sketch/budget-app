import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, 'index.html'), path.join(dist, 'index.html'));
await cp(path.join(root, 'src'), path.join(dist, 'src'), { recursive: true });
await cp(path.join(root, 'public'), dist, { recursive: true });

for (const file of ['index.html', 'src/data-boundary.js', 'src/core.js', 'src/runtime.js', 'src/base.css', 'src/responsive.css', 'manifest.webmanifest', 'sw.js', 'sw-policy.js', 'icon-192.png', 'icon-512.png']) {
  await stat(path.join(dist, file));
}

const html = await readFile(path.join(dist, 'index.html'), 'utf8');
if (!html.includes('Wealth Command') || !html.includes('/src/data-boundary.js') || !html.includes('/src/runtime.js')) {
  throw new Error('Build validation failed: expected app shell was not produced.');
}

console.log('Wealth Command PWA build complete.');
