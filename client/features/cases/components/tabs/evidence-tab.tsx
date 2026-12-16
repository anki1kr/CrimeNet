"use client";

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCaseEvidence } from '@/features/evidence/api/evidence';
import { FileSheet } from '@/features/evidence/components/detail/file-sheet';
import type { EvidenceItem } from '@/features/evidence/components/vault/vault-grid';
import { PendingImports } from '@/features/evidence/components/import/pending-imports';
import { UploadWizard } from '@/features/evidence/components/upload/upload-wizard';
import { VaultOrchestrator } from '@/features/evidence/components/vault/vault-orchestrator';

export function EvidenceTab({ caseId }: { caseId: string }) {
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState<EvidenceItem | null>(null);
  const evidence = useCaseEvidence(caseId);

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" variant={uploading ? 'secondary' : 'default'} aria-expanded={uploading} onClick={() => setUploading((v) => !v)} className="gap-2">
          <Upload className="w-4 h-4" /> {uploading ? 'Close upload' : 'Upload evidence'}
        </Button>
      </div>
      {uploading ? <UploadWizard caseId={caseId} /> : null}
      <PendingImports caseId={caseId} files={evidence.data?.pendingImports ?? []} />
      {evidence.isError ? (
        <div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">
          The evidence list could not be loaded.
          <Button size="sm" variant="outline" className="ml-3" onClick={() => void evidence.refetch()}>Try again</Button>
        </div>
      ) : (
        <VaultOrchestrator data={evidence.data?.items ?? []} isLoading={evidence.isLoading} onOpen={setOpen} />
      )}
      <FileSheet file={open} onClose={() => setOpen(null)} />
    </div>
  );
}
