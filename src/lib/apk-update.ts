import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * In-app update: downloads the GitHub release APK into the app cache and
 * opens the system installer. Implemented by ApkUpdatePlugin (Android).
 */

export interface ApkUpdatePlugin {
  download(options: { url: string }): Promise<{ path: string; size: number }>;
  cancel(): Promise<void>;
  install(options: { path?: string }): Promise<{ needsPermission: boolean }>;
  clear(): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: { percent: number; received: number; total: number }) => void,
  ): Promise<PluginListenerHandle>;
}

interface PluginListenerHandle {
  remove(): Promise<void>;
}

export const ApkUpdate = registerPlugin<ApkUpdatePlugin>('ApkUpdate');

export interface DownloadHandle {
  path: string;
  size: number;
}

/** True when the native download → install flow is available. */
export function isNativeUpdate(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('ApkUpdate');
}

/**
 * Downloads the APK with progress callbacks (0–100). Resolves with the local
 * path so the caller can later hand it to `install()`.
 */
export async function downloadUpdate(
  url: string,
  onPercent?: (percent: number) => void,
): Promise<DownloadHandle> {
  if (!isNativeUpdate()) throw new Error('native_update_unavailable');
  const listener = await ApkUpdate.addListener(
    'downloadProgress',
    (event) => onPercent?.(event.percent),
  );
  try {
    return await ApkUpdate.download({ url });
  } finally {
    await listener.remove();
  }
}

/** Opens the system installer for a previously downloaded APK. */
export async function installUpdate(path?: string): Promise<{ needsPermission: boolean }> {
  if (!isNativeUpdate()) throw new Error('native_update_unavailable');
  return ApkUpdate.install(path ? { path } : {});
}

/** Removes any downloaded APK (used when the user checks again). */
export async function clearUpdate(): Promise<void> {
  if (!isNativeUpdate()) return;
  await ApkUpdate.clear();
}
