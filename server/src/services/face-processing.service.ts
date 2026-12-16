import { downloadAsBuffer } from '../storage/object-store.js';
import prisma from '../lib/db.js';
import { detectAndEmbed } from '../face-recognition/face-service.client.js';
import { upsertFaceVector } from '../vector-search/face-vector.service.js';
import { matchFace } from '../face-recognition/face-match.service.js';

export async function processFaceEmbeddings(
  evidenceFileId: string,
  r2ObjectKey: string,
  policeStationId: string,
  fileName = 'image.jpg',
  mimeType = 'image/jpeg',
) {
  const buffer = await downloadAsBuffer(r2ObjectKey);
  const { engine, modelVersion, dim, faces } = await detectAndEmbed(buffer, fileName, mimeType);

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
