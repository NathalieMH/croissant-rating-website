// Photo preparation in the browser: resize to 1600 px, re-encode as JPEG (which drops all EXIF,
// including GPS), and make a 400 px thumbnail. HEIC falls back to heic2any when the browser can't decode it.

export const FULL_MAX = 1600;
export const THUMB_MAX = 400;
const FULL_LIMIT = 1_400_000;

let heicLoader = null;
function loadHeic2any() {
  heicLoader ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'assets/vendor/heic2any/heic2any.min.js';
    s.onload = () => resolve(window.heic2any);
    s.onerror = () => reject(new Error('heic2any could not be loaded'));
    document.head.append(s);
  });
  return heicLoader;
}

const isHeic = (file) => /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '');

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (err) {
    if (!isHeic(file)) throw err;
    const heic2any = await loadHeic2any();
    const jpeg = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
    return createImageBitmap(Array.isArray(jpeg) ? jpeg[0] : jpeg);
  }
}

function encode(bitmap, max, quality) {
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const hgt = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, hgt);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, hgt);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encoding failed'))), 'image/jpeg', quality));
}

/** Returns { full, thumb } JPEG blobs. */
export async function preparePhoto(file) {
  const bitmap = await decode(file);
  let full = await encode(bitmap, FULL_MAX, 0.8);
  if (full.size > FULL_LIMIT) full = await encode(bitmap, FULL_MAX, 0.65);
  const thumb = await encode(bitmap, THUMB_MAX, 0.75);
  bitmap.close?.();
  return { full, thumb };
}

export async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToBlob(b64, type = 'image/jpeg') {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}
