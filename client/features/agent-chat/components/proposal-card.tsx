'use client';

import { Button } from '@/components/ui/button';
import type { ChatMessage } from '../types';

function describe(message: ChatMessage): string {
  const p = message.proposal;
  if (!p) return 'A change to the case graph.';
  const name = (id: string | undefined, kind: string) => (id ? `${message.resolvedNames?.[id] ?? kind} (${id})` : kind);

  if (p.type === 'LinkPersonToEvidence') return `Link ${name(p.personId, 'a person')} to ${name(p.evidenceFileId, 'a file')} as ${p.relationshipType}.`;
  if (p.type === 'LinkPersonToPerson') return `Link ${name(p.personAId, 'a person')} to ${name(p.personBId, 'a person')} as ${p.relationshipType}.`;
  if (p.type === 'LinkPersonToAsset') return `Record that ${name(p.personId, 'a person')} owns ${name(p.assetId, 'an asset')}.`;
  return `Import ${p.format} records from ${name(p.evidenceFileId, 'a file')}.`;
}

/** Nothing is written to the graph until an officer approves it here. */
export function ProposalCard({ message, busy, onApprove, onReject }: { message: ChatMessage; busy: boolean; onApprove: () => void; onReject: () => void }) {
  return (
    <div className="w-full space-y-2 rounded-md border border-attention p-3 text-sm">
      <p className="font-medium">Proposed change to the graph. It is not saved yet.</p>
      <p className="break-words">{describe(message)}</p>
      <p className="text-muted-foreground">Reason: {message.proposal?.reasoning}</p>
      <div className="flex gap-2 pt-1">
        <Button size="sm" onClick={onApprove} disabled={busy}>
          Approve change
        </Button>
        <Button size="sm" variant="outline" onClick={onReject} disabled={busy}>
          Reject
        </Button>
      </div>
    </div>
  );
}
