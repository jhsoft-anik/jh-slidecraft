import { Capacitor } from '@capacitor/core';
import { WEB_VAULT_KEY } from './storageKeys';
import { SecureVault } from './secureVaultPlugin';

export type VaultProtection = 'keystore' | 'software';

export class VaultError extends Error {
  readonly code: 'unavailable' | 'corrupt' | 'crypto';

  constructor(code: 'unavailable' | 'corrupt' | 'crypto', message: string) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}

const SOFTWARE_PREFIX = 'sw1';
const KEYSTORE_PREFIX = 'ks1';

let protectionPromise: Promise<VaultProtection> | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function resolveProtection(): Promise<VaultProtection> {
  if (!Capacitor.isNativePlatform()) return 'software';
  try {
    const result = await SecureVault.isAvailable();
    return result.available ? 'keystore' : 'software';
  } catch {
    return 'software';
  }
}

export function getVaultProtection(): Promise<VaultProtection> {
  if (!protectionPromise) protectionPromise = resolveProtection();
  return protectionPromise;
}

async function getWebKey(): Promise<CryptoKey> {
  if (!globalThis.crypto?.subtle) {
    throw new VaultError('unavailable', 'Web Crypto is not available in this WebView.');
  }
  let raw = localStorage.getItem(WEB_VAULT_KEY);
  if (!raw) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    raw = bytesToBase64(bytes);
    localStorage.setItem(WEB_VAULT_KEY, raw);
  }
  const bytes = base64ToBytes(raw);
  return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
}

async function encryptSoftware(plaintext: string): Promise<string> {
  const key = await getWebKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return `${SOFTWARE_PREFIX}.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipher))}`;
}

async function decryptSoftware(payload: string): Promise<string> {
  const [prefix, ivPart, dataPart] = payload.split('.');
  if (prefix !== SOFTWARE_PREFIX || !ivPart || !dataPart) {
    throw new VaultError('corrupt', 'Unrecognised vault payload.');
  }
  try {
    const key = await getWebKey();
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(ivPart) },
      key,
      base64ToBytes(dataPart),
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new VaultError('corrupt', 'The saved key could not be decrypted.');
  }
}

export async function encryptSecret(plaintext: string): Promise<string> {
  const protection = await getVaultProtection();
  if (protection === 'keystore') {
    try {
      const result = await SecureVault.encrypt({ value: plaintext });
      if (!result.value) throw new Error('Empty ciphertext');
      return `${KEYSTORE_PREFIX}.${result.value}`;
    } catch {
      // If the native bridge is unavailable, fall back to software encryption
      // rather than blocking the user from saving a key.
      protectionPromise = Promise.resolve('software');
    }
  }
  return encryptSoftware(plaintext);
}

export async function decryptSecret(payload: string): Promise<string> {
  if (payload.startsWith(`${KEYSTORE_PREFIX}.`)) {
    try {
      const result = await SecureVault.decrypt({ value: payload.slice(KEYSTORE_PREFIX.length + 1) });
      if (!result.value) throw new Error('Empty plaintext');
      return result.value;
    } catch {
      throw new VaultError('unavailable', 'Android Keystore could not unlock this key.');
    }
  }
  if (payload.startsWith(`${SOFTWARE_PREFIX}.`)) {
    return decryptSoftware(payload);
  }
  throw new VaultError('corrupt', 'Unrecognised vault payload.');
}
