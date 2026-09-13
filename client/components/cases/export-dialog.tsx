'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';

interface ExportDialogProps {
  caseId: string;
}

export function ExportDialog({ caseId }: ExportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [exportResult, setExportResult] = useState<any>(null);

  const exportMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/cases/${caseId}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters: { includeEvidence: true, includeGraph: true } }),
      });
      if (!res.ok) throw new Error('Failed to initiate export');
      return res.json();
    },
    onSuccess: (data) => {
      setExportResult(data.data);
    },
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      setIsOpen(open);
      if (!open) setExportResult(null);
    }}>
      <DialogTrigger className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 gap-2">
        <Download className="w-4 h-4" />
        Export Case
      </DialogTrigger>
      
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Case Data</DialogTitle>
          <DialogDescription>
            Compile a full archive of this case, including evidence, entity resolution records, and graph analytics.
          </DialogDescription>
        </DialogHeader>

        {!exportResult ? (
          <div className="flex flex-col gap-4 py-4">
            <p className="text-sm text-muted-foreground">
              This process creates an auditable record of the export request.
              A transaction will be securely written to the ledger.
            </p>
            <div className="flex justify-end">
              <Button 
                onClick={() => exportMutation.mutate()} 
                disabled={exportMutation.isPending}
              >
                {exportMutation.isPending ? 'Processing...' : 'Confirm Export'}
              </Button>
            </div>
            {exportMutation.isError && (
              <p className="text-destructive text-sm">Failed to export. Check your permissions.</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-4">
            <div className="p-4 bg-muted/30 border rounded-lg space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Export ID</span>
                <span className="font-mono font-medium">{exportResult.id}</span>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span className="text-muted-foreground">Status</span>
                <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-200">
                  Ready
                </Badge>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span className="text-muted-foreground">Ledger Tx ID</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {exportResult.ledgerTxId || 'pending'}
                </Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Created At</span>
                <span>{new Date(exportResult.createdAt).toLocaleString()}</span>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setIsOpen(false)}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
