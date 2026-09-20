import { AppError } from '../types/app-error.js';
import { env } from '../env.js';
import { downloadFromR2 } from '../lib/r2.js';
import prisma from '../lib/db.js';
import { inngest } from '../inngest/client.js';
import { faceUpsertEvent } from '../inngest/pinecone-upsert.js';
import { matchFace } from '../face-recognition/face-match.service.js';
import { resolveNewFaceIdentity } from '../face-recognition/face-identity-resolution.service.js';
import FormData from 'form-data';

export async function processFaceEmbeddings(
  evidenceFileId: string,
  r2ObjectKey: string,
  policeStationId: string,
  fileName?: string
) {
  const buffer = await downloadFromR2(r2ObjectKey);

  // Extract candidate hint from filename if present
  let hintedPersonIds: string[] = [];
  if (fileName) {
    const FILENAME_HINT_PATTERN = /^([A-Za-z0-9_-]+)_[A-Za-z0-9_-]+\.\w+$/;
    const match = fileName.match(FILENAME_HINT_PATTERN);
    if (match) {
      const hint = match[1];
      const matchingCases = await prisma.case.findMany({
        where: {
          firNumber: { contains: hint, mode: 'insensitive' },
          policeStationId
        },
        include: {
          personLinks: true
        }
      });
      
      console.log('matchingCases:', JSON.stringify(matchingCases));
      for (const c of matchingCases) {
        for (const pc of c.personLinks) {
          hintedPersonIds.push(pc.personId);
        }
      }
    }
  }

  // Send to Python service
  const formData = new FormData();
  formData.append('file', buffer, { filename: 'image.jpg', contentType: 'image/jpeg' });

  const res = await fetch(`${env.FACE_RECOGNITION_SERVICE_URL}/detect-and-embed`, {
    method: 'POST',
    headers: {
      'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY
    },
    body: formData as any,
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw AppError.serviceUnavailable(
      502,
      `Face recognition service failed: ${errorBody}`
    );
  }

  const { faces } = (await res.json()) as {
    faces: Array<{ bbox: number[], det_score: number, embedding: number[] }>
  };

  if (!faces || faces.length === 0) return;

  // Postgres-first write path
  const createdFaces = [];

  for (const f of faces) {
    const row = await prisma.faceEmbedding.create({
      data: {
        evidenceFileId,
        policeStationId,
        boundingBox: f.bbox,
        detectorConfidence: f.det_score,
        status: 'PENDING',
        pineconeSyncedAt: null,
      }
    });

    createdFaces.push({
      id: row.id,
      embedding: f.embedding,
      policeStationId,
      status: row.status,
    });
  }

  // Trigger pinecone upsert Inngest event first, so vectors exist
  await inngest.send(
    faceUpsertEvent.create({
      faces: createdFaces,
    })
  );

  // We perform face matching *after* vector is upserted, but we don't have to wait for the event.
  // Wait, if we use Pinecone query, the vector must be indexed. That takes a few seconds.
  // Actually, we can just query Pinecone directly with the extracted 512-d vector right now!
  for (const face of createdFaces) {
    // For admin role in background task, we can use unscoped search or scope to station
    const candidates = await matchFace(face.embedding, 'INSPECTOR', policeStationId);
    
    let bestMatchPersonId: string | null = null;
    
    if (candidates.length > 0) {
      // Prioritize candidate if they match the hint
      const hintedCandidate = candidates.find(c => c.person && hintedPersonIds.includes(c.person.id));
      if (hintedCandidate) {
        bestMatchPersonId = hintedCandidate.person!.id;
      } else {
        const bestMatch = candidates.sort((a, b) => b.score - a.score)[0];
        if (bestMatch && bestMatch.person) {
          bestMatchPersonId = bestMatch.person.id;
        }
      }
    } else if (hintedPersonIds.length > 0) {
      // If there are no biometric candidates (e.g., person's first photo), surface the hinted person
      bestMatchPersonId = hintedPersonIds[0] || null;
    }
    
    if (bestMatchPersonId) {
      await prisma.faceEmbedding.update({
        where: { id: face.id },
        data: {
          personId: bestMatchPersonId,
          status: 'PENDING',
        },
      });
    } else {
      // No match -> create new Person and try FIR inference
      await resolveNewFaceIdentity(face.id, evidenceFileId);
    }
  }
}
