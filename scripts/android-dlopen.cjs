/**
 * Android shared storage (e.g. /storage/emulated/0) is mounted in a way that
 * prevents Node from dlopen-ing native addons in place. Copy each native addon
 * to a writable internal cache before loading it.
 *
 * This file is a no-op on desktop platforms and on paths that are already
 * inside the app sandbox.
 */
const { copyFileSync, existsSync, mkdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');

if (process.platform === 'android' && typeof process.dlopen === 'function') {
  const originalDlopen = process.dlopen;
  const cacheDir =
    process.env.JH_DLOPEN_CACHE ||
    '/data/user/0/ai.antigem/files/usr/tmp/opencode/jh-native-cache';

  process.dlopen = function dlopen(module, filename, flags) {
    if (typeof filename === 'string' && filename.startsWith('/storage/')) {
      try {
        mkdirSync(cacheDir, { recursive: true });
        const hash = createHash('sha1').update(filename).digest('hex').slice(0, 12);
        const basename = filename.split('/').pop() || 'native.node';
        const staged = join(cacheDir, `${hash}-${basename}`);
        if (!existsSync(staged)) copyFileSync(filename, staged);
        return originalDlopen.call(this, module, staged, flags);
      } catch (error) {
        console.error('[jh-dlopen] Could not stage native addon:', filename, error);
      }
    }
    return originalDlopen.call(this, module, filename, flags);
  };
}
