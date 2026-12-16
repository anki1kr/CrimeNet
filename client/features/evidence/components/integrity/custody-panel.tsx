'use client';

import { HashBadge } from '@/components/sentinel/core/hash-badge';
import { Button } from '@/components/ui/button';
import { useCan } from '@/lib/hooks/use-can';
import { useLedgerRecord, type EvidenceDetail } from '../../api/file';

const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const ORIGINS = { UPLOAD: 'Uploaded to the case', CHAT: 'Attached in the case chat', BULK: 'Added in a bulk upload' };

interface CustodyEvent {
  key: string;
  title: string;
  at?: string;
  details: string[];
  hashes: Array<[label: string, value: string]>;
}

/** Only what the server recorded about this file, oldest first. */
function eventsOf(evidence: EvidenceDetail['evidence']): CustodyEvent[] {
  const received: CustodyEvent = {
    key: 'received',
    title: 'Received',
    at: evidence.uploadedAt,
    details: [
      ...(evidence.origin ? [ORIGINS[evidence.origin]] : []),
      evidence.uploadedById ? `By account ${evidence.uploadedById}` : 'The uploading account is not recorded',
    ],
    hashes: [
      ['SHA-256', evidence.sha256Hash],
      ...(evidence.sha512Hash ? [['SHA-512', evidence.sha512Hash] as [string, string]] : []),
    ],
  };
  const copies = (evidence.artifacts ?? []).map((copy): CustodyEvent => ({
    key: copy.id,
    title: `Copy made: ${copy.kind.toLowerCase().replaceAll('_', ' ')}`,
    at: copy.createdAt,
    details: [`Made with ${copy.tool} ${copy.toolVersion}`],
    hashes: [['SHA-256', copy.sha256]],
  }));
  const anchor: CustodyEvent = {
    key: 'ledger',
    title: evidence.ledgerTxId ? 'Fingerprint recorded on the ledger' : 'Not yet recorded on the ledger',
    details: [],
    hashes: [],
  };
  return [received, ...[...copies].sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!)), anchor];
}

function LedgerRecord({ fileId, sha256 }: { fileId: string; sha256: string }) {
  const record = useLedgerRecord(fileId, sha256);
  const allowed = useCan('evidence', 'verify');
  const found = record.data;
  if (!allowed) return null;

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" disabled={record.isPending} onClick={() => record.mutate()}>
        {record.isPending ? 'Asking the ledger...' : 'Show ledger proof'}
      </Button>
      {record.error && <p role="alert" className="text-sm text-destructive">{record.error.message}</p>}
      {found && found.seq === undefined && (
        <p role="status" className="rounded-md border border-destructive p-3 text-sm text-destructive">
          The ledger has no entry for this file.
        </p>
      )}
      {found && found.seq !== undefined && (
        <div role="status" className={`space-y-1 rounded-md border p-3 text-sm ${found.verified ? 'border-verified' : 'border-destructive text-destructive'}`}>
          <p className="font-medium">
            {found.verified
              ? `Ledger entry ${found.seq} holds this fingerprint.`
              : `Ledger entry ${found.seq} holds a different fingerprint.`}
          </p>
          {found.entryHash && (
            <p className="flex flex-wrap items-center gap-2">Entry hash <HashBadge hash={found.entryHash} /></p>
          )}
        </div>
      )}
    </div>
  );
}

/** Where a file has been, from receipt to the ledger. */
export function CustodyPanel({ evidence }: { evidence: EvidenceDetail['evidence'] }) {
  return (
    <div className="space-y-3">
      <ol className="space-y-3 border-l pl-4 text-sm">
        {eventsOf(evidence).map((event) => (
          <li key={event.key} className="space-y-1">
            <p className="font-medium">{event.title}</p>
            {event.at && <p className="text-xs text-muted-foreground">{when.format(new Date(event.at))}</p>}
            {event.details.map((line) => (
              <p key={line} className="text-xs break-all text-muted-foreground">{line}</p>
            ))}
            {event.hashes.map(([label, value]) => (
              <p key={label} className="flex flex-wrap items-center gap-2 text-xs">
                {label} <HashBadge hash={value} />
              </p>
            ))}
          </li>
        ))}
      </ol>
      <LedgerRecord fileId={evidence.id} sha256={evidence.sha256Hash} />
      <p className="text-xs text-muted-foreground">
        Views and downloads are written to the audit log. This panel cannot list them.
      </p>
    </div>
  );
}
