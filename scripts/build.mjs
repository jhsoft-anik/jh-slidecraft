import { spawnSync } from 'node:child_process';

const tsc = spawnSync(
  process.execPath,
  ['./node_modules/typescript/bin/tsc', '-b'],
  { stdio: 'inherit' },
);
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

const vite = spawnSync(
  process.execPath,
  ['./scripts/vite-run.mjs', 'build'],
  { stdio: 'inherit' },
);
process.exit(vite.status ?? 1);
