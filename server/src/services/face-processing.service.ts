import { AppError } from '../types/app-error.js';
import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';
import { downloadAsBuffer } from '../storage/object-store.js';
import prisma from '../lib/db.js';
import FormData from 'form-data';
import { upsertFaceVector } from '../vector-search/face-vector.service.js';
import { matchFace } from '../face-recognition/face-match.service.js';

interface PythonFaceResult {
  engine: string;
  modelVersion: string;
  dim: number;
  faces: Array<{
    bbox: number[];
    det_score: number;
    embedding: number[];
    keypoints: number[][];
    pose: number[];
    quality_score: number;
    quality: any;
    restored: boolean;
  }>;
}

export async function processFaceEmbeddings(
  evidenceFileId: string,
  r2ObjectKey: string,
  policeStationId: string,
  fileName?: string
) {
  const buffer = await downloadAsBuffer(r2ObjectKey);

  const formData = new FormData();
  formData.append('file', buffer, { filename: 'image.jpg', contentType: 'image/jpeg' });

  const res = await fetch(`${env.FACE_RECOGNITION_SERVICE_URL}/detect-and-embed`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: formData as any,
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw AppError.serviceUnavailable(502, `Face recognition service failed: ${errorBody}`);
  }

  const { engine, modelVersion, dim, faces } = (await res.json()) as PythonFaceResult;

  if (!faces || faces.length === 0) return;

  const createdFaces = [];

  for (const f of faces) {
    const row = await prisma.faceEmbedding.create({
      data: {
        evidenceFileId,
        policeStationId,
        boundingBox: f.bbox,
        detectorConfidence: f.det_score,
        status: 'PENDING',
        engine,
        modelVersion,
        dim,
        qualityScore: f.quality_score,
        quality: f.quality,
        restored: f.restored,
        sourceKind: 'PHOTO', // Default to PHOTO, can be dynamic later
        pineconeSyncedAt: new Date(), // Set as synced since we do it inline
      }
    });

    // Write to vector store inline
    await upsertFaceVector(row.id, f.embedding, {
      policeStationId,
      qualityScore: f.quality_score,
    });

    createdFaces.push({ id: row.id, embedding: f.embedding, qualityScore: f.quality_score });
  }

  let hasUnmatched = false;

  // After storing all of them, match against known gallery
  for (const face of createdFaces) {
    // Only high-quality faces that are NOT restored should trigger automated suggestions, 
    // but the matching logic in `matchFace` will handle the actual candidate surfacing. 
    // We just pass it through.
    const candidates = await matchFace(
      face.embedding, 
      'INSPECTOR', 
      policeStationId, 
      face.id // passing probeId to exclude self
    );
    
    if (candidates.length > 0 && candidates[0] && candidates[0].person) {
      // Pick best
      const bestMatchPersonId = candidates[0].person.id;
      
      await prisma.faceEmbedding.update({
        where: { id: face.id },
        data: {
          personId: bestMatchPersonId,
          status: 'PENDING',
        },
      });
    } else {
      hasUnmatched = true;
    }
  }

  if (hasUnmatched) {
    const evidenceFile = await prisma.evidenceFile.findUnique({
      where: { id: evidenceFileId },
      select: { caseId: true }
    });
    if (evidenceFile) {
      const { clusterUnknownFaces } = await import('../face-recognition/face-clustering.service.js');
      await clusterUnknownFaces(evidenceFile.caseId);
    }
  }
}
