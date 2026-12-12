import { fitWithin } from './lib';

const SENDABLE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface PreparedImage {
  file: Blob;
  fileName: string;
}

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));

/**
 * Shrinks a receipt photo to at most 1600 px as JPEG before upload: phone photos are often
 * 3–8 MB, and the model reads a 1600 px receipt just as well. Falls back to the original file
 * when the browser cannot decode it (it is then sent as is, if the server accepts it).
 */
export const prepareReceiptImage = async (file: File): Promise<PreparedImage> => {
  try {
    const bitmap = await createImageBitmap(file);
    const size = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
    bitmap.close();
    const blob = await toJpeg(canvas);
    if (blob) return { file: blob, fileName: 'receipt.jpg' };
  } catch {
    // Fall through to sending the original.
  }
  if (!SENDABLE_TYPES.includes(file.type)) throw new Error('Use a JPEG, PNG or WebP photo.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('That photo is too large. Use one under 5 MB.');
  return { file, fileName: file.name || 'receipt' };
};
