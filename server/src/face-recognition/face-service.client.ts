import { z } from 'zod';
import { env } from '../env.js';
import { AppError } from '../types/app-error.js';
import { serviceHeaders } from '../utils/service-headers.js';

/** Mirrors the reply of `/detect-and-embed` in face-recognition-service/main.py. */
const replySchema = z.object({
  engine: z.string(),
  modelVersion: z.string(),
  dim: z.number().int(),
  faces: z.array(
    z.object({
      bbox: z.array(z.number()),
      det_score: z.number(),
      embedding: z.array(z.number()),
      keypoints: z.array(z.array(z.number())),
      pose: z.array(z.number()),
      quality_score: z.number(),
      quality: z.record(z.string(), z.json()),
      restored: z.boolean(),
    }),
  ),
});

export type FaceServiceReply = z.infer<typeof replySchema>;

export async function detectAndEmbed(
  image: Buffer,
  fileName: string,
  mimeType: string,
): Promise<FaceServiceReply> {
  // The platform FormData and Blob: `fetch` writes the multipart boundary header for these.
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(image)], { type: mimeType }), fileName);

  const response = await fetch(`${env.FACE_RECOGNITION_SERVICE_URL}/detect-and-embed`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: form,
  });

  if (response.status === 400 || response.status === 413) {
    throw AppError.badRequest(400, 'The face service could not read this image (unsupported format or too large).');
  }
  if (!response.ok) {
    throw AppError.serviceUnavailable(502, `Face recognition service failed with status ${response.status}`);
  }

  const parsed = replySchema.safeParse(await response.json());
  if (!parsed.success) {
    throw AppError.serviceUnavailable(502, 'Face recognition service sent an unexpected reply');
  }
  return parsed.data;
}
