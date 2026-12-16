import { LedgerExplorer } from '@/features/security/components/ledger/ledger-explorer';

export default function LedgerPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Ledger</h1>
        <p className="text-sm text-muted-foreground">Fingerprints of evidence and decisions, kept so that later changes can be detected.</p>
      </div>
      <LedgerExplorer />
    </div>
  );
}
