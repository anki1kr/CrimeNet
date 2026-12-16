import { runStage } from '../steps/run-stage.js';
import { anchorOriginalStep } from '../steps/anchor-original.step.js';
import { extractFacesStep } from '../steps/extract-faces.step.js';

export async function imagePipeline({ event, step }: any) {
  const { evidenceFileId, caseId, storageKey, fileName, mimeType } = event.data;

  await runStage(step, 'ANCHOR_ORIGINAL', evidenceFileId, async () => {
    await anchorOriginalStep({ evidenceFileId });
  });

  await runStage(step, 'FACES', evidenceFileId, async () => {
    await extractFacesStep({ evidenceFileId, caseId, storageKey, fileName, mimeType });
  });
}
