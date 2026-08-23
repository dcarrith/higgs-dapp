/**
 * Client-side image downscaling for DataLayer-safe uploads.
 *
 * Reuses the BosonFeed pattern (FileReader -> Image -> canvas -> JPEG) so
 * Particle article images stay within DataStore payload budgets:
 * max 1000px on the long edge, JPEG quality 0.82.
 *
 * Defensive by design: any canvas/Image failure resolves to the raw
 * data URL instead of rejecting, so the upload path never throws in
 * jsdom (where toDataURL is not implemented) or in restricted browsers.
 */

export const DEFAULT_IMAGE_MAX_DIMENSION = 1000;
export const DEFAULT_IMAGE_QUALITY = 0.82;

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || typeof FileReader === 'undefined') {
      reject(new Error('FileReader unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert an image File to a downscaled JPEG data URL.
 * Resolves to the raw data URL when downscaling is impossible.
 */
export function downscaleImageFile(file, maxDim = DEFAULT_IMAGE_MAX_DIMENSION, quality = DEFAULT_IMAGE_QUALITY) {
  return fileToDataUrl(file)
    .then((rawUrl) => {
      return new Promise((resolve) => {
        if (!rawUrl || typeof Image === 'undefined' || typeof document === 'undefined') {
          resolve(rawUrl);
          return;
        }
        const img = new Image();
        img.onload = () => {
          try {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (!w || !h || (w <= maxDim && h <= maxDim)) {
              resolve(rawUrl);
              return;
            }
            const scale = maxDim / Math.max(w, h);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx || typeof ctx.drawImage !== 'function' || typeof canvas.toDataURL !== 'function') {
              resolve(rawUrl);
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (err) {
            resolve(rawUrl);
          }
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      });
    })
    .catch(() => null);
}
