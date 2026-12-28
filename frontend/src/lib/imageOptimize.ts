export const LOGO_MAX_BYTES = 100 * 1024;
export const ACCEPTED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_LOGO_EDGE = 768;
const QUALITY_STEPS = [0.94, 0.88, 0.8, 0.72, 0.64, 0.56, 0.48];
const SCALE_STEPS = [1, 0.88, 0.76, 0.65, 0.54, 0.44, 0.35, 0.28];

export interface OptimizedLogo {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
  name: string;
}

function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  const base64 = dataUrl.slice(comma + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected logo image.'));
    reader.readAsDataURL(blob);
  });
}

function webpEncodingSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

async function loadSource(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
    } catch {
      // Fall back to an image element for browsers that cannot decode through createImageBitmap.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not open the selected logo image.'));
      img.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function optimizeLogoImage(file: File): Promise<OptimizedLogo> {
  if (!(ACCEPTED_LOGO_TYPES as readonly string[]).includes(file.type)) {
    throw new Error('Choose a PNG, JPG or WEBP image for your school logo.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('That image is too large. Choose a PNG, JPG or WEBP file under 10 MB.');
  }

  const loaded = await loadSource(file);
  try {
    if (!loaded.width || !loaded.height) {
      throw new Error('Could not read the dimensions of the selected logo image.');
    }

    const maxEdge = Math.max(loaded.width, loaded.height);
    if (file.size < LOGO_MAX_BYTES && maxEdge <= MAX_LOGO_EDGE) {
      return {
        dataUrl: await blobToDataUrl(file),
        bytes: file.size,
        width: loaded.width,
        height: loaded.height,
        name: file.name,
      };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not process the logo image.');

    const outputType = webpEncodingSupported()
      ? 'image/webp'
      : file.type === 'image/jpeg'
        ? 'image/jpeg'
        : 'image/png';
    const baseScale = Math.min(1, MAX_LOGO_EDGE / maxEdge);

    for (const factor of SCALE_STEPS) {
      const scale = baseScale * factor;
      const width = Math.max(1, Math.round(loaded.width * scale));
      const height = Math.max(1, Math.round(loaded.height * scale));

      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      if (outputType === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loaded.source, 0, 0, width, height);

      const qualities: Array<number | undefined> = outputType === 'image/png' ? [undefined] : QUALITY_STEPS;
      for (const quality of qualities) {
        const dataUrl = canvas.toDataURL(outputType, quality);
        const bytes = dataUrlBytes(dataUrl);
        if (bytes > 0 && bytes < LOGO_MAX_BYTES) {
          return { dataUrl, bytes, width, height, name: file.name };
        }
      }
    }

    throw new Error('Could not reduce this logo below 100 KB. Try a simpler PNG, JPG or WEBP image.');
  } finally {
    loaded.cleanup();
  }
}
