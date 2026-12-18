import './android-dlopen.cjs';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

await build({
  root,
  logLevel: 'warn',
  configFile: false,
  resolve: {
    alias: { '@': `${root}src` },
  },
  build: {
    ssr: `${root}scripts/verify-templates.ts`,
    outDir: `${root}.verify-out`,
    emptyOutDir: true,
    minify: false,
    target: 'node18',
  },
});

// Importing runs the checks; the entry exits non-zero when any fail.
await import(new URL('../.verify-out/verify-templates.js', import.meta.url).href);
