'use client';

import { Button } from '@/components/ui/button';
import { useMuleScore, useTrails, useWatchList } from '../api/use-money';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const sentence = (rule: string) => rule.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function AccountDetail({ caseId, accountId, nameOf, handles }: {
  caseId: string;
  accountId: string;
  nameOf: (id: string) => string;
  handles: string[];
}) {
  const mule = useMuleScore(caseId, accountId);
  const trails = useTrails(caseId, accountId);
  const watchList = useWatchList(caseId);

  return (
    <section aria-label={`Account ${nameOf(accountId)}`} className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Account {nameOf(accountId)}</h2>
        <Button variant="outline" size="sm" disabled={watchList.isPending}
          onClick={() => watchList.mutate(accountId, { onSuccess: (list) => save('watch-list.csv', list.csv) })}>
          Export watch list
        </Button>
      </div>
      {watchList.error && <p role="alert" className="text-sm text-destructive">{watchList.error.message}</p>}
      <p className="text-sm text-muted-foreground break-all">
        {handles.length > 0 ? `UPI handles: ${handles.join(', ')}` : 'No UPI handle is recorded for this account.'}
      </p>

      <div className="space-y-1">
        <h3 className="font-medium">Mule account signs</h3>
        {mule.error ? (
          <p role="alert" className="text-destructive">{mule.error.message}</p>
        ) : !mule.data ? (
          <p role="status">Working...</p>
        ) : (
          <>
            <p>Score {mule.data.score} of 100 ({mule.data.riskBand.toLowerCase()} risk). A score is a lead to check, not a finding.</p>
            {mule.data.firedRules.length === 0 ? (
              <p className="text-muted-foreground">No rule was triggered.</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {mule.data.firedRules.map((r) => (
                  <li key={r.rule}>{sentence(r.rule)}: {Number(r.value.toFixed(2))} (limit {r.threshold})</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Where the money went</h3>
        {trails.error ? (
          <p role="alert" className="text-destructive">{trails.error.message}</p>
        ) : !trails.data ? (
          <p role="status">Following the transfers...</p>
        ) : trails.data.length === 0 ? (
          <p className="text-muted-foreground">No onward transfer from this account in the records.</p>
        ) : (
          trails.data.map((trail) => (
            <ol key={trail.hops.map((h) => h.transactionId).join()} className="rounded border p-2 text-sm">
              {trail.hops.map((hop) => (
                <li key={hop.transactionId}>
                  {nameOf(hop.fromAccountId)} → {nameOf(hop.toAccountId)}: {rupees(hop.amount)} on{' '}
                  {new Date(hop.occurredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </li>
              ))}
            </ol>
          ))
        )}
      </div>
    </section>
  );
}
