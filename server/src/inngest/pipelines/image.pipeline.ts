import { runStage, skipStage } from '../steps/run-stage.js';
import { anchorOriginalStep } from '../steps/anchor-original.step.js';
import { extractFacesStep } from '../steps/extract-faces.step.js';
import { textStages } from './document.pipeline.js';

// The image formats the text reader accepts (parsers/image/chunk-image.ts).
const READABLE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

export async function imagePipeline({ event, step }: any) {
  const { evidenceFileId, caseId, storageKey, fileName, mimeType } = event.data;

  await runStage(step, 'ANCHOR_ORIGINAL', evidenceFileId, async () => {
    await anchorOriginalStep({ evidenceFileId });
  });

  await runStage(step, 'FACES', evidenceFileId, async () => {
    await extractFacesStep({ evidenceFileId, caseId, storageKey, fileName, mimeType });
  });

  // A photographed or scanned page carries text too.
  if (!READABLE.includes(mimeType)) {
    await skipStage(step, 'PERSIST_CHUNKS', evidenceFileId, 'Text is not read from this image format.');
    return;
  }
  await textStages({ event, step });
}
