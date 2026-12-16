"use client";

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCaseEvidence } from '@/features/evidence/api/evidence';
import { UploadWizard } from '@/features/evidence/components/upload/upload-wizard';
import { VaultOrchestrator } from '@/features/evidence/components/vault/vault-orchestrator';

export function EvidenceTab({ caseId }: { caseId: string }) {
  const [uploading, setUploading] = useState(false);
  const evidence = useCaseEvidence(caseId);

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" variant={uploading ? 'secondary' : 'default'} aria-expanded={uploading} onClick={() => setUploading((v) => !v)} className="gap-2">
          <Upload className="w-4 h-4" /> {uploading ? 'Close upload' : 'Upload evidence'}
        </Button>
      </div>
      {uploading ? <UploadWizard caseId={caseId} /> : null}
      {evidence.isError ? (
        <div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">
          The evidence list could not be loaded.
          <Button size="sm" variant="outline" className="ml-3" onClick={() => void evidence.refetch()}>Try again</Button>
        </div>
      ) : (
        <VaultOrchestrator data={evidence.data ?? []} isLoading={evidence.isLoading} />
      )}
    </div>
  );
}
