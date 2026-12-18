/**
 * Compresses a File/Blob using an HTML5 canvas.
 * - Resizes the longer dimension to maxDim pixels (preserving aspect ratio).
 * - Encodes as JPEG at the given quality (0-1).
 * - Returns a Blob of the compressed image.
 *
 * Usage:
 *   const compressed = await compressImage(file, 1280, 0.8);
 *   const base64 = await compressedToBase64(compressed);
 */
export async function compressImage(
  file: File,
  maxDim: number = 1280,
  quality: number = 0.8
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Calculate new dimensions preserving aspect ratio
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = (height * maxDim) / width;
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = (width * maxDim) / height;
            height = maxDim;
          }
        }

        // Create canvas and draw
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No 2D context'));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Return as Blob (JPEG)
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error('Canvas blob is null'));
            resolve(blob);
          },
          'image/jpeg',
          quality
        );
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

/**
 * Converts a Blob to a base64 data URL string.
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(blob);
  });
}

/**
 * Extracts the base64 data portion (without the "data:image/jpeg;base64," prefix).
 */
export function stripDataUrl(dataUrl: string): string {
  return dataUrl.replace(/^data:[^;]+;base64,/, '');
}