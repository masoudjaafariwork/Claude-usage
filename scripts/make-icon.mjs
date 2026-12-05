// Renders the app icon — a dark rounded square with two progress rings (mint session ring, coral
// brand ring) — to build/icon.png. electron-builder turns that PNG into .ico / .icns / Linux icons,
// and scripts/build.mjs copies it to dist/ for the Linux window icon and the About dialog.
// The drawing itself lives in src/main/tray-icon.ts (`appIconPng`): the tray icon is the same icon,
// drawn at runtime at its exact pixel sizes (D108).
// Usage: node scripts/make-icon.mjs [outFile] [size]   (default: build/icon.png, 1024)
// The PNG is committed; re-run only when the design changes.
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = resolve(process.argv[2] ?? join(root, 'build/icon.png'));
const size = Number(process.argv[3] ?? 1024);

// TypeScript, so bundle it on the fly.
const bundle = await esbuild.build({
  entryPoints: [join(root, 'src/main/tray-icon.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  logLevel: 'warning',
});
const { appIconPng } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, appIconPng(size));
console.log(`Icon written to ${outFile} (${size}×${size})`);
