import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Build stamp shown in the parent area, so parents can see which version runs.
let commit = 'dev';
try {
  commit = execSync('git rev-parse --short HEAD').toString().trim();
} catch {
  // not a git checkout
}
const stamp = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${commit}`;

/**
 * Writes the list of the build's files into the service worker (public/sw.js, FILES), which
 * puts them into its cache on install: the game works offline after the first visit, and the
 * worker knows which cached files belong to older builds.
 */
function precacheList() {
  let out = 'dist';
  return {
    name: 'slides-and-ice-precache-list',
    apply: 'build',
    configResolved(config) {
      out = config.build.outDir;
    },
    closeBundle() {
      const walk = (dir) =>
        readdirSync(join(out, dir), { withFileTypes: true }).flatMap((f) =>
          f.isDirectory() ? walk(`${dir}${f.name}/`) : [`${dir}${f.name}`],
        );
      // The page itself is cached under the address of its folder, as the browser asks for it.
      const files = [
        './',
        ...walk('')
          .filter((f) => f !== 'sw.js' && f !== 'index.html')
          .sort(),
      ];
      const file = join(out, 'sw.js');
      const sw = readFileSync(file, 'utf8');
      if (!sw.includes('const FILES = [];')) throw new Error('sw.js: no place for the list of files');
      writeFileSync(file, sw.replace('const FILES = [];', `const FILES = ${JSON.stringify(files)};`));
    },
  };
}

export default defineConfig({
  base: './',
  resolve: {
    // Phaser's own source files, so src/phaser.js can take only the parts the game uses. The
    // package lets only its full bundle be imported, so the folder is named here.
    alias: {
      'phaser-src': fileURLToPath(new URL('node_modules/phaser/src', import.meta.url)),
    },
  },
  build: {
    // The engine chunk (Phaser's parts, every scene and the art) is about 1.1 MB. The limit sits
    // just above it, so the build warns when it grows, for example when a new part of Phaser
    // comes in.
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: { main: 'index.html' } },
  },
  plugins: [precacheList()],
  // The stages (src/stages/) keep their own tests on node --test: npm run test:stages.
  test: { exclude: [...configDefaults.exclude, 'src/stages/**'] },
  define: {
    __BUILD__: JSON.stringify(stamp),
    // The switches Phaser's own build sets. Both renderers stay: WebGL, and canvas for phones
    // without it. Phaser's sound stays out, the game makes its own (core/sfx.js).
    'typeof CANVAS_RENDERER': JSON.stringify(true),
    'typeof WEBGL_RENDERER': JSON.stringify(true),
    'typeof WEBGL_DEBUG': JSON.stringify(false),
    'typeof FEATURE_SOUND': JSON.stringify(false),
    'typeof PLUGIN_CAMERA3D': JSON.stringify(false),
    'typeof PLUGIN_FBINSTANT': JSON.stringify(false),
  },
});
