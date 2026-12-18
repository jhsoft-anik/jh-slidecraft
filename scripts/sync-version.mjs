import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

/**
 * sync-version.mjs
 *
 * Single source of truth for JH SlideCraft versioning.
 *
 * Reads `version` from package.json (or accepts --bump / --set flags),
 * then updates:
 *   - package.json        (version field)
 *   - src/config/app.ts   (__APP_VERSION__ -> literal string)
 *   - android/app/build.gradle (versionName + auto-incremented versionCode)
 *
 * Usage:
 *   node ./scripts/sync-version.mjs                # report current version
 *   node ./scripts/sync-version.mjs --bump patch   # 1.3.0 -> 1.3.1
 *   node ./scripts/sync-version.mjs --bump minor   # 1.3.0 -> 1.4.0
 *   node ./scripts/sync-version.mjs --bump major   # 1.3.0 -> 2.0.0
 *   node ./scripts/sync-version.mjs --set 2.1.0    # set exact version
 */

const ROOT = process.cwd();
const PACKAGE_JSON = `${ROOT}/package.json`;
const APP_TS = `${ROOT}/src/config/app.ts`;
const BUILD_GRADLE = `${ROOT}/android/app/build.gradle`;

function parseSemVer(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version));
  if (!match) throw new Error(`Invalid semver: ${version}`);
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

function formatSemVer({ major, minor, patch }) {
  return `${major}.${minor}.${patch}`;
}

function bump(version, part) {
  const v = parseSemVer(version);
  if (part === 'major') return { major: v.major + 1, minor: 0, patch: 0 };
  if (part === 'minor') return { major: v.major, minor: v.minor + 1, patch: 0 };
  if (part === 'patch') return { major: v.major, minor: v.minor, patch: v.patch + 1 };
  throw new Error(`Unknown bump part: ${part}`);
}

function readPackageJson() {
  return JSON.parse(readFileSync(PACKAGE_JSON, 'utf8'));
}

function writePackageJson(pkg) {
  writeFileSync(PACKAGE_JSON, `${JSON.stringify(pkg, null, 2)}\n`);
}

function readFile(path) {
  return readFileSync(path, 'utf8');
}

function writeFile(path, content) {
  writeFileSync(path, content);
}

function updateAppTs(content, version) {
  // The first run replaces __APP_VERSION__ with a literal string, so later
  // runs must target the existing `version: 'x.y.z'` field as well.
  if (content.includes('__APP_VERSION__')) {
    return content.replace(/__APP_VERSION__/g, `'${version}'`);
  }
  return content.replace(/version:\s*'[^']*'/, `version: '${version}'`);
}

function updateBuildGradle(content, versionName, versionCode) {
  let next = content;
  next = next.replace(/versionName\s+"[\d.]+"/g, `versionName "${versionName}"`);
  next = next.replace(/versionCode\s+\d+/g, `versionCode ${versionCode}`);
  return next;
}

function main() {
  const args = process.argv.slice(2);
  let bumpPart = null;
  let setVersion = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--bump' && args[i + 1]) {
      bumpPart = args[++i];
    } else if (args[i] === '--set' && args[i + 1]) {
      setVersion = args[++i];
    }
  }

  const pkg = readPackageJson();
  const currentVersion = pkg.version;

  let nextVersion;
  if (setVersion) {
    nextVersion = setVersion;
  } else if (bumpPart) {
    nextVersion = formatSemVer(bump(currentVersion, bumpPart));
  } else {
    nextVersion = currentVersion;
  }

  const parsed = parseSemVer(nextVersion);

  // Update package.json
  pkg.version = nextVersion;
  writePackageJson(pkg);

  // Update src/config/app.ts
  const appTs = readFile(APP_TS);
  const nextAppTs = updateAppTs(appTs, nextVersion);
  writeFile(APP_TS, nextAppTs);

  // Update android/app/build.gradle
  const gradle = readFile(BUILD_GRADLE);
  const currentVersionCodeMatch = /versionCode\s+(\d+)/.exec(gradle);
  const currentVersionCode = currentVersionCodeMatch ? Number(currentVersionCodeMatch[1]) : 1;
  const nextVersionCode = setVersion || bumpPart ? currentVersionCode + 1 : currentVersionCode;
  const nextGradle = updateBuildGradle(gradle, nextVersion, nextVersionCode);
  writeFile(BUILD_GRADLE, nextGradle);

  console.log(`Synced version: ${currentVersion} -> ${nextVersion}`);
  console.log(`  package.json   version = ${nextVersion}`);
  console.log(`  src/config/app.ts  APP_VERSION = ${nextVersion}`);
  console.log(`  android/app/build.gradle versionName = ${nextVersion}, versionCode = ${nextVersionCode}`);
}

try {
  main();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
