import { runStage, skipStage } from '../steps/run-stage.js';
import { featureState } from '../../config/features.js';
import { env } from '../../env.js';
import { anchorOriginalStep } from '../steps/anchor-original.step.js';
import { chunkAndPersistStep } from '../steps/chunk-and-persist.step.js';
import { extractEntitiesStep } from '../steps/extract-entities.step.js';
import { embedAndIndexStep } from '../steps/embed-index.step.js';
import { linkEntitiesStep } from '../steps/link-entities.step.js';

export async function documentPipeline({ event, step }: any) {
  const { evidenceFileId } = event.data;

  // 1. Anchor Original in Ledger
  await runStage(step, 'ANCHOR_ORIGINAL', evidenceFileId, async () => {
    await anchorOriginalStep({ evidenceFileId });
  });

  await textStages({ event, step });
}

/** Reading the text of a file and using it: shared by documents and images. */
export async function textStages({ event, step }: any) {
  const { evidenceFileId, caseId, storageKey, mimeType, fileName } = event.data;

  // 2. Chunk and Persist to Postgres
  await runStage(step, 'PERSIST_CHUNKS', evidenceFileId, async () => {
    await chunkAndPersistStep({ evidenceFileId, caseId, storageKey, fileName, mimeType });
  });

  // 3. NLP Analysis & Extraction
  await runStage(step, 'ANALYZE', evidenceFileId, async () => {
    await extractEntitiesStep({ evidenceFileId });
  });

  // 4. Entity Linking / Resolution
  await runStage(step, 'LINK_ENTITIES', evidenceFileId, async () => {
    await linkEntitiesStep({ evidenceFileId, caseId });
  });

  // 5. Embed and index. Optional: without a provider the rest of the file is still usable,
  // and the chunks stay unsynced for the reconciler to index once one is set.
  const embeddings = featureState(env, 'embeddings');
  if (!embeddings.configured) {
    const reason = `Meaning-based search is not available for this file. Set ${embeddings.missing.join(', ')}.`;
    await skipStage(step, 'EMBED_INDEX', evidenceFileId, reason);
    return;
  }
  await runStage(step, 'EMBED_INDEX', evidenceFileId, async () => {
    await embedAndIndexStep({ evidenceFileId, caseId });
  });
}
