'use client';

import { Button } from '@/components/ui/button';
import { useCan } from '@/lib/hooks/use-can';
import { useIntegrityCheck, useProcessingSteps, type EvidenceDetail } from '../../api/file';

const STEP_NAMES: Record<string, string> = {
  INIT: 'Received',
  ANCHOR_ORIGINAL: 'Fingerprint recorded on the ledger',
  FACES: 'Faces checked',
  PERSIST_CHUNKS: 'Text read',
  ANALYZE: 'Names and numbers picked out',
  LINK_ENTITIES: 'People linked to the case',
  EMBED_INDEX: 'Added to meaning search',
  COMPLETE: 'Finished',
};
const STEP_STATES: Record<string, string> = { COMPLETED: 'Done', SKIPPED: 'Not done', ERROR: 'Failed', RUNNING: 'Running' };

const LABELS: Record<string, string> = {
  accused: 'Read as accused',
  complainant: 'Complainant',
  witness: 'Witnesses',
  victim: 'Victims',
  person: 'People',
  mobile: 'Mobile numbers',
  vehicle: 'Vehicles',
  location: 'Places',
  date: 'Dates',
};

const CHECKS: Record<string, string> = {
  MATCH: 'matches',
  MISMATCH: 'DOES NOT MATCH',
  MISSING: 'is missing',
  NOT_ANCHORED: 'was never recorded',
  NOT_CHECKED: 'could not be checked',
};

export function Integrity({ fileId }: { fileId: string }) {
  const check = useIntegrityCheck(fileId);
  const allowed = useCan('evidence', 'verify');
  const result = check.data;
  if (!allowed) return null;

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
        {check.isPending ? 'Checking...' : 'Check integrity'}
      </Button>
      {check.error && <p role="alert" className="text-sm text-destructive">{check.error.message}</p>}
      {result && (
        <div role="status" className={`rounded-md border p-3 text-sm ${result.verified ? '' : 'border-destructive text-destructive'}`}>
          <p className="font-medium">{result.verified ? 'The file is unchanged.' : 'The file could not be verified.'}</p>
          <p>Stored file: {CHECKS[result.stored] ?? result.stored}. Ledger record: {CHECKS[result.ledger] ?? result.ledger}.</p>
        </div>
      )}
    </div>
  );
}

export function ReadDetails({ entities }: { entities: EvidenceDetail['entities'] }) {
  if (entities.length === 0) return <p className="text-sm text-muted-foreground">Nothing was picked out of this file.</p>;
  const groups = new Map<string, Set<string>>();
  for (const entity of entities) {
    if (!groups.has(entity.label)) groups.set(entity.label, new Set());
    groups.get(entity.label)!.add(entity.text);
  }
  return (
    <>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        {[...groups].map(([label, values]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{LABELS[label] ?? label}</dt>
            <dd>{[...values].join(', ')}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Read by software. Check each against the file before relying on it.</p>
    </>
  );
}

export function Steps({ fileId }: { fileId: string }) {
  const steps = useProcessingSteps(fileId);
  if (steps.isPending) return <p role="status" className="text-sm">Loading...</p>;
  if (steps.error) return <p role="alert" className="text-sm text-destructive">{steps.error.message}</p>;
  // A step that was retried shows its latest outcome.
  const latest = new Map(steps.data.map((step) => [step.stage, step]));
  return (
    <ol className="space-y-1 text-sm">
      {[...latest.values()].map((step) => (
        <li key={step.stage}>
          <span className={step.status === 'ERROR' ? 'text-destructive' : ''}>
            {STEP_NAMES[step.stage] ?? step.stage}: {STEP_STATES[step.status] ?? step.status}
          </span>
          {step.error && <span className="block text-xs text-muted-foreground">{step.error}</span>}
        </li>
      ))}
    </ol>
  );
}
