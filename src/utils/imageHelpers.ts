import type { UploadedImageInfo } from '../types';

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateImageFile(file: File): string | null {
  const mime = file.type.toLowerCase();
  const hasValidMime = ALLOWED_TYPES.has(mime);
  const hasValidExt = ALLOWED_EXTENSIONS.test(file.name);

  if (!hasValidMime && !hasValidExt) {
    return 'Unsupported file format. Please upload a PNG, JPG, JPEG, or WEBP image.';
  }

  const maxBytes = 20 * 1024 * 1024; // 20 MB ceiling
  if (file.size > maxBytes) {
    return 'Image exceeds the 20 MB limit. Please choose a smaller file.';
  }

  return null;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image file.'));
    img.src = src;
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function processImageFile(file: File): Promise<UploadedImageInfo> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const dataUrl = await readAsDataUrl(file);
  const img = await loadHtmlImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  // Normalize mime type
  let mimeType = file.type.toLowerCase();
  if (!ALLOWED_TYPES.has(mimeType)) {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'png') mimeType = 'image/png';
    else if (ext === 'webp') mimeType = 'image/webp';
    else mimeType = 'image/jpeg';
  }
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

  // Downscale payload sent to API if larger than 1600px on longest side to keep memory & latency low
  let apiBase64 = dataUrl.split(',')[1] || '';
  const maxDim = Math.max(width, height);
  if (maxDim > 1600 || file.size > 3.5 * 1024 * 1024) {
    const scale = Math.min(1, 1600 / maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outputMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
      const resizedUrl = canvas.toDataURL(outputMime, 0.9);
      apiBase64 = resizedUrl.split(',')[1] || apiBase64;
      mimeType = outputMime;
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    dataUrl,
    base64: apiBase64,
    mimeType,
    fileName: file.name,
    fileSize: file.size,
    width,
    height,
  };
}

export async function createThumbnailDataUrl(sourceDataUrl: string): Promise<string> {
  try {
    const img = await loadHtmlImage(sourceDataUrl);
    const maxEdge = 220;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.68);
  } catch {
    return '';
  }
}
