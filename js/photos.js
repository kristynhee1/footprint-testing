// Turning a file from the user's computer into something we can store.
import exifr from '../vendor/exifr.js';

/** GPS and date from the photo's hidden EXIF data, if the camera wrote any. */
async function readMeta(file) {
  const [gps, tags] = await Promise.all([
    exifr.gps(file).catch(() => null),
    exifr.parse(file, ['DateTimeOriginal']).catch(() => null),
  ]);
  const valid = gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude) && (gps.latitude || gps.longitude);
  return {
    gps: valid ? { lat: gps.latitude, lon: gps.longitude } : null,
    takenAt: tags?.DateTimeOriginal?.getTime?.() || 0,
  };
}

function shrink(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality));
}

/**
 * Returns { gps, takenAt, name, blob, thumb }. Throws if the browser can't open the image
 * (typically HEIC outside Safari). Re-encoding also strips the hidden GPS data from the saved copy.
 */
export async function processPhoto(file) {
  const meta = await readMeta(file);
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return {
      ...meta,
      name: file.name.replace(/\.[^.]+$/, ''),
      blob: await shrink(bitmap, 2000, 0.86),
      thumb: await shrink(bitmap, 520, 0.8),
    };
  } finally {
    bitmap.close();
  }
}
