import { createHash } from 'node:crypto';
import { cloudinaryConfigured, config } from '@/lib/config';

const c = config.cloudinary;

function signParams(params: Record<string, string | number>) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(toSign + c.apiSecret).digest('hex');
}

export const UPLOAD_FOLDERS = ['products', 'categories', 'testimonials', 'reels'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

/**
 * Parameters for a signed *direct* browser→Cloudinary upload. Files never pass through
 * Vercel (no function time / bandwidth), and the signature locks down what may be uploaded:
 *  - fixed folder, image formats only
 *  - incoming transformation caps the stored original at 1600px with automatic quality,
 *    which keeps Cloudinary storage and bandwidth small
 */
export function createUploadSignature(folder: UploadFolder) {
  if (!cloudinaryConfigured()) throw new Error('Cloudinary is not configured');
  const params = {
    allowed_formats: 'jpg,jpeg,png,webp,avif',
    folder: `${c.folder}/${folder}`,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: `c_limit,w_${c.maxDimension},h_${c.maxDimension},q_auto:good`,
  };
  return {
    cloudName: c.cloudName,
    apiKey: c.apiKey,
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`,
    maxBytes: c.maxBytes,
    params,
    signature: signParams(params),
  };
}

/** Signed direct upload for a short reel clip: stored copy is capped at 720p with eco quality. */
export const VIDEO_MAX_BYTES = 30 * 1024 * 1024;
export function createVideoUploadSignature() {
  if (!cloudinaryConfigured()) throw new Error('Cloudinary is not configured');
  const params = {
    allowed_formats: 'mp4,mov,webm',
    folder: `${c.folder}/reels`,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: 'c_limit,w_720,h_1280,q_auto:eco',
  };
  return {
    cloudName: c.cloudName,
    apiKey: c.apiKey,
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloudName}/video/upload`,
    maxBytes: VIDEO_MAX_BYTES,
    params,
    signature: signParams(params),
  };
}

export const CLOUDINARY_VIDEO_URL_PREFIX = () => `https://res.cloudinary.com/${c.cloudName}/video/upload/`;

export function isAllowedVideo(url: string, publicId?: string | null): boolean {
  if (!c.cloudName || !url.startsWith(CLOUDINARY_VIDEO_URL_PREFIX())) return false;
  return !!publicId && publicId.startsWith(`${c.folder}/reels/`) && !publicId.includes('..');
}

export const CLOUDINARY_URL_PREFIX = () => `https://res.cloudinary.com/${c.cloudName}/image/upload/`;

/** Only accept images that live in our Cloudinary account/folder, or static assets under /images. */
export function isAllowedImage(url: string, publicId?: string | null): boolean {
  if (url.startsWith('/images/') && !url.includes('..')) return !publicId;
  if (!c.cloudName) return false;
  if (!url.startsWith(CLOUDINARY_URL_PREFIX())) return false;
  return !!publicId && publicId.startsWith(`${c.folder}/`) && !publicId.includes('..');
}

/** Deletes assets (best effort). Skipped silently when not configured. */
export async function destroyImages(publicIds: string[], resourceType: 'image' | 'video' = 'image') {
  const ids = [...new Set(publicIds.filter((p) => p && p.startsWith(`${c.folder}/`)))];
  if (!ids.length || !cloudinaryConfigured()) return;
  // One bulk Admin-API call instead of N destroy calls.
  const auth = Buffer.from(`${c.apiKey}:${c.apiSecret}`).toString('base64');
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    const qs = batch.map((id) => `public_ids[]=${encodeURIComponent(id)}`).join('&');
    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloudName}/resources/${resourceType}/upload?${qs}&invalidate=true`, {
        method: 'DELETE',
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.error('[cloudinary] destroy failed', res.status);
    } catch (e) {
      console.error('[cloudinary] destroy error', (e as Error).message);
    }
  }
}

/** Inserts delivery transformations (format/quality auto + width cap) into a Cloudinary URL. */
export function cloudinaryDeliveryUrl(url: string, width?: number) {
  const marker = '/image/upload/';
  const i = url.indexOf(marker);
  if (i === -1 || !url.startsWith('https://res.cloudinary.com/')) return url;
  const t = ['f_auto', 'q_auto', width ? `w_${width}` : null, width ? 'c_limit' : null].filter(Boolean).join(',');
  return `${url.slice(0, i + marker.length)}${t}/${url.slice(i + marker.length)}`;
}

/** Delivery URL for videos: auto format + eco quality to keep bandwidth low. */
export function cloudinaryVideoDeliveryUrl(url: string) {
  const marker = '/video/upload/';
  const i = url.indexOf(marker);
  if (i === -1 || !url.startsWith('https://res.cloudinary.com/')) return url;
  return `${url.slice(0, i + marker.length)}f_auto,q_auto:eco/${url.slice(i + marker.length)}`;
}
