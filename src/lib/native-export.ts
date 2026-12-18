import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { blobToBase64, stripDataUrl } from './image-compression';

export const EXPORT_ROOT = 'JH_SlideCraft';

export interface SavedExport {
  path: string;
  uri: string;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'deck';
}

/**
 * Persists a generated blob under Documents/JH_SlideCraft on Android.
 * Capacitor Filesystem only accepts base64 for binary writes on native, so
 * the blob is converted before writeFile. Returns null on web.
 */
export async function saveExportBlob(
  fileName: string,
  blob: Blob,
  subfolder = '',
): Promise<SavedExport | null> {
  if (!Capacitor.isNativePlatform()) return null;

  const safeName = sanitizeFileName(fileName);
  const path = [EXPORT_ROOT, subfolder, safeName].filter(Boolean).join('/');
  const base64 = stripDataUrl(await blobToBase64(blob));

  await Filesystem.writeFile({
    path,
    data: base64,
    directory: Directory.Documents,
    recursive: true,
  });

  const { uri } = await Filesystem.getUri({ path, directory: Directory.Documents });
  return { path, uri };
}

export async function shareSavedExport(
  saved: SavedExport,
  dialogTitle = 'Share file',
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const { value } = await Share.canShare();
  if (!value) return false;
  await Share.share({
    title: saved.path.split('/').pop() ?? 'JH SlideCraft export',
    text: saved.path,
    files: [saved.uri],
    dialogTitle,
  });
  return true;
}

export function isNativeExport(): boolean {
  return Capacitor.isNativePlatform();
}

export function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}
