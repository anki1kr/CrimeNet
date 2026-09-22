import * as fs from 'fs';
import * as path from 'path';

const filePath = path.join('server', 'src', 'face-recognition', 'face-identity-resolution.service.ts');
let text = fs.readFileSync(filePath, 'utf-8');

const replacement = `  // Step 2: query NER entities across the whole case
  let inferredName: string | null = null;

  if (evidenceFile) {
    const entities = await prisma.extractedEntity.findMany({
      where: {
        evidenceFile: { caseId: evidenceFile.caseId },
        label: 'person'
      }
    });

    const tally = new Map<string, { originalText: string; count: number }>();

    for (const entity of entities) {
      if (!entity.text) continue;
      const normalized = entity.normalized ? entity.normalized.toLowerCase() : entity.text.toLowerCase();
      const existing = tally.get(normalized);
      if (existing) {
        existing.count += 1;
      } else {
        tally.set(normalized, { originalText: entity.normalized || entity.text, count: 1 });
      }
    }
`;

// use regex to replace step 2 and 3
text = text.replace(/  \/\/ â”€â”€ Step 2:[\s\S]*?(?=    \/\/ Determine the mode)/, replacement);

fs.writeFileSync(filePath, text, 'utf-8');
