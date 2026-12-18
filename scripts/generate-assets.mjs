import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg, initWasm } from '@resvg/resvg-wasm';

const root = fileURLToPath(new URL('..', import.meta.url));
const wasmPath = new URL('../node_modules/@resvg/resvg-wasm/index_bg.wasm', import.meta.url);

await initWasm(await readFile(wasmPath));

const iconOnly = await readFile(new URL('../assets/icon-only.svg', import.meta.url), 'utf8');
const iconForeground = await readFile(
  new URL('../assets/icon-foreground.svg', import.meta.url),
  'utf8',
);
const iconBackground = await readFile(
  new URL('../assets/icon-background.svg', import.meta.url),
  'utf8',
);

function render(svg, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: 'rgba(0,0,0,0)',
  });
  return resvg.render().asPng();
}

async function writePng(path, svg, width) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, render(svg, width));
}

const assetTargets = [
  ['assets/icon-only.png', iconOnly, 1024],
  ['assets/icon-foreground.png', iconForeground, 1024],
  ['assets/icon-background.png', iconBackground, 1024],
  ['public/apple-touch-icon.png', iconOnly, 180],
];

for (const [relative, svg, width] of assetTargets) {
  await writePng(`${root}${relative}`, svg, width);
}

const androidRes = `${root}android/app/src/main/res`;
try {
  await readFile(`${androidRes}/values/styles.xml`, 'utf8');
} catch {
  console.log('Android project not found yet; web icons generated. Run again after `npm run cap:add`.');
  process.exit(0);
}

const legacy = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
];
const adaptive = [
  ['mdpi', 108],
  ['hdpi', 162],
  ['xhdpi', 216],
  ['xxhdpi', 324],
  ['xxxhdpi', 432],
];

for (const [density, size] of legacy) {
  const dir = `${androidRes}/mipmap-${density}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/ic_launcher.png`, render(iconOnly, size));
  await writeFile(`${dir}/ic_launcher_round.png`, render(iconOnly, size));
}

for (const [density, size] of adaptive) {
  const dir = `${androidRes}/mipmap-${density}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/ic_launcher_foreground.png`, render(iconForeground, size));
}

const anyDpi = `${androidRes}/mipmap-anydpi-v26`;
await mkdir(anyDpi, { recursive: true });
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
await writeFile(`${anyDpi}/ic_launcher.xml`, adaptiveXml);
await writeFile(`${anyDpi}/ic_launcher_round.xml`, adaptiveXml);

const values = `${androidRes}/values`;
await mkdir(values, { recursive: true });
await writeFile(
  `${values}/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#F7FAFF</color>
</resources>
`,
);

const drawable = `${androidRes}/drawable`;
await mkdir(drawable, { recursive: true });
await writeFile(
  `${drawable}/launch_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/white" />
</layer-list>
`,
);

console.log('Generated web icons, Android launcher icons, and launch background.');
