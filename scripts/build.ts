// Bundles the three Electron entry points with esbuild into out/.
// Type checking is separate (`npm run typecheck`); esbuild only strips types.

import { build, type BuildOptions } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';

const common: BuildOptions = {
  bundle: true,
  sourcemap: 'linked',
  target: 'es2023',
  logLevel: 'warning',
};

await rm('out', { recursive: true, force: true });
await mkdir('out/renderer', { recursive: true });

await Promise.all([
  // Main process: Node, CommonJS. Native and Electron modules stay external.
  build({
    ...common,
    entryPoints: ['src/main/main.ts'],
    outfile: 'out/main.cjs',
    platform: 'node',
    format: 'cjs',
    external: ['electron', 'koffi'],
  }),
  // Preload runs sandboxed: it may only require('electron'), so it is one file.
  build({
    ...common,
    entryPoints: ['src/preload/preload.ts'],
    outfile: 'out/preload.cjs',
    platform: 'node',
    format: 'cjs',
    external: ['electron'],
  }),
  // Renderer: a plain browser script.
  build({
    ...common,
    entryPoints: ['src/renderer/main.ts'],
    outfile: 'out/renderer/renderer.js',
    platform: 'browser',
    format: 'iife',
  }),
  copyFile('src/renderer/index.html', 'out/renderer/index.html'),
  copyFile('src/renderer/styles.css', 'out/renderer/styles.css'),
]);

console.log('build: out/ ready');
