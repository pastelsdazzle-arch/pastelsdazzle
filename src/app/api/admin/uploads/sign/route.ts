import { z } from 'zod';
import { adminApi } from '@/lib/api';
import { cloudinaryConfigured } from '@/lib/config';
import { ApiError, json, readJson } from '@/lib/http';
import { createUploadSignature, createVideoUploadSignature, UPLOAD_FOLDERS } from '@/lib/integrations/cloudinary';
import { enforceRateLimit } from '@/lib/security/rate-limit';

const body = z.object({ folder: z.enum(UPLOAD_FOLDERS), kind: z.enum(['image', 'video']).default('image') });

/** Hands the browser a short-lived signature to upload straight to Cloudinary (files never touch Vercel). */
export const POST = adminApi(async (req, { admin }) => {
  if (!cloudinaryConfigured()) throw new ApiError(503, 'Image uploads are not configured', 'uploads_unavailable');
  await enforceRateLimit(`upload-sign:${admin.id}`, 60, 10 * 60, { message: 'Upload limit reached, try again in a few minutes.' });
  const { folder, kind } = await readJson(req, body, 1024);
  if (kind === 'video') {
    if (folder !== 'reels') throw new ApiError(422, 'Videos can only be uploaded for reels', 'bad_request');
    return json(createVideoUploadSignature());
  }
  return json(createUploadSignature(folder));
});
