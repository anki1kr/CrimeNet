"use client";

import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, FileSignature, Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';

interface ExportRecord {
  id: string;
  status: string;
}

/** Throws unless the server says the package is complete. */
async function exportCase(caseId: string): Promise<ExportRecord> {
  const res = (await apiClient.POST('/api/cases/{id}/export', { params: { path: { id: caseId } } })) as {
    data?: { data?: ExportRecord };
    error?: { message?: string };
  };
  const record = res.data?.data;
  if (res.error || record?.status !== 'COMPLETED') throw new Error(res.error?.message || 'The export did not complete.');
  return record;
}

export function TimelineExport({ caseId, className = '' }: { caseId?: string; className?: string }) {
  const exporting = useMutation({ mutationFn: exportCase });

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <Button variant="outline" size="sm" onClick={() => window.print()} className="h-7 gap-1.5 text-xs">
        <Printer className="w-4 h-4" /> Print timeline
      </Button>
      {caseId ? (
        <Button
          variant="outline"
          size="sm"
          disabled={exporting.isPending}
          onClick={() => exporting.mutate(caseId)}
          title="A signed ZIP of the case's evidence files and custody log"
          className="h-7 gap-1.5 text-xs"
        >
          {exporting.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSignature className="w-4 h-4" />}
          Export signed case package
        </Button>
      ) : null}
      {exporting.data ? (
        <a href={`/api/cases/${caseId}/export/${exporting.data.id}/download`} className="inline-flex items-center gap-1 text-xs font-medium underline">
          <Download className="w-3.5 h-3.5" /> Download package
        </a>
      ) : null}
      {exporting.isError ? <span role="alert" className="text-xs text-destructive">{exporting.error.message}</span> : null}
    </div>
  );
}
