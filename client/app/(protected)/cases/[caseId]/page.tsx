'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExportDialog } from '@/components/cases/export-dialog';
import { Map, Share2, BotMessageSquare, Check, Copy } from 'lucide-react';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AgentChatPanel } from '@/features/agent-chat/components/agent-chat-panel';
import { useCan } from '@/lib/hooks/use-can';
import { apiClient } from '@/lib/api/client';
import { AppError } from '@/lib/api/error';
import { firLabel, humanise } from '@/features/cases/lib/format';
import { ErrorState } from '@/features/cases/components/states';
import { CaseWorkspaceTabs } from '@/features/cases/components/case-workspace-tabs';

export default function CaseDetailPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params);
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['cases', 'detail', caseId],
    queryFn: async () => {
      const res = await apiClient.GET('/api/cases/{caseId}', { params: { path: { caseId } } }) as any;
      if (res.error) throw new AppError(res.error.message || 'The case could not be loaded.', res.response?.status ?? 500);
      return res.data;
    },
    retry: (count, err) => !(err instanceof AppError && err.status < 500) && count < 2,
  });

  const c = (data as any)?.data;

  // The permission the server asks for; only a supervisor holds it.
  const canExport = useCan('case', 'export', caseId);

  if (isLoading) return <div className="p-8">Loading case details...</div>;
  if (!c) {
    // Only a 404 means the case does not exist; every other failure is reported as a failure.
    if (error instanceof AppError && error.status === 404) return <div className="p-8 text-destructive">Case not found.</div>;
    return (
      <div className="p-8">
        <ErrorState title="The case could not be loaded" message={error?.message} onRetry={() => void refetch()} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 w-full max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 shrink-0">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{c.firNumber ? firLabel(c.firNumber, c.firYear) : c.id}</h1>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={copied ? 'FIR number copied' : 'Copy FIR number'}
              title={copied ? 'Copied' : 'Copy FIR number'}
              onClick={() => {
                void navigator.clipboard.writeText(firLabel(c.firNumber || c.id, c.firYear)).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                });
              }}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </Button>
            <Badge variant="outline">{humanise(c.status)}</Badge>
            {c.classification && <Badge variant="secondary">{humanise(c.classification)}</Badge>}
            {c.legalHold && <Badge variant="destructive">Legal hold</Badge>}
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Sheet>
            <SheetTrigger render={<Button className="gap-2" />}>
              <BotMessageSquare className="w-4 h-4" /> Ask about this case
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col">
              <SheetHeader className="sr-only">
                <SheetTitle>Ask about this case</SheetTitle>
              </SheetHeader>
              <AgentChatPanel caseId={caseId} />
            </SheetContent>
          </Sheet>
          <Link href={`/cases/${caseId}/graph`}>
            <Button variant="outline" className="gap-2"><Share2 className="w-4 h-4" /> Graph</Button>
          </Link>
          <Link href={`/map?caseId=${caseId}`}>
            <Button variant="outline" className="gap-2"><Map className="w-4 h-4" /> Map</Button>
          </Link>
          {canExport && <ExportDialog caseId={caseId} />}
        </div>
      </div>

      <CaseWorkspaceTabs caseId={caseId} />
    </div>
  );
}
