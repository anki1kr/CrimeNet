'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { exportCase, exportDownloadUrl } from '@/features/cases/api/export-case';

export function ExportDialog({ caseId }: { caseId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const exporting = useMutation({ mutationFn: exportCase });
  const record = exporting.data;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) exporting.reset();
      }}
    >
      <DialogTrigger render={<Button variant="outline" className="gap-2" />}>
        <Download className="w-4 h-4" /> Export case
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export this case</DialogTitle>
          <DialogDescription>
            A signed ZIP holding the evidence files, the fingerprint of each one, the custody record and a PDF summary.
          </DialogDescription>
        </DialogHeader>

        {record ? (
          <div className="flex flex-col gap-3">
            <p role="status" className="text-sm font-medium">The package is ready.</p>
            <p className="text-sm text-muted-foreground">
              {record.ledgerAnchorId
                ? 'Its fingerprint is recorded on the ledger.'
                : 'The ledger could not be reached, so its fingerprint is not recorded there.'}
            </p>
            <a href={exportDownloadUrl(caseId, record.id)} className="text-sm font-medium underline">
              Download package
            </a>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">The export is written to the audit log under your name.</p>
            {exporting.isError && <p role="alert" className="text-sm text-destructive">{exporting.error.message}</p>}
            <div className="flex justify-end">
              <Button onClick={() => exporting.mutate(caseId)} disabled={exporting.isPending}>
                {exporting.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {exporting.isPending ? 'Building the package' : 'Export'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
