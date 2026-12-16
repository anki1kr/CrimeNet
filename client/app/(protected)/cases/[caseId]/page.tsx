'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExportDialog } from '@/components/cases/export-dialog';
import { Map, Share2, BotMessageSquare } from 'lucide-react';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AgentChatPanel } from '@/features/agent-chat/components/agent-chat-panel';
import { useCan } from '@/lib/hooks/use-can';
import { apiClient } from '@/lib/api/client';
import { AppError } from '@/lib/api/error';
import { ErrorState } from '@/features/cases/components/states';
import { CaseWorkspaceTabs } from '@/features/cases/components/case-workspace-tabs';

export default function CaseDetailPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params);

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

  const canExport = useCan('caseExport', 'create', caseId) || useCan('caseExport', 'write', caseId);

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
    <div className="flex flex-col gap-6 p-4 md:p-8 w-full max-w-[1600px] mx-auto h-[calc(100vh-theme(spacing.16))]">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">{c.firNumber || c.id}</h1>
            <Badge variant="outline">{c.status}</Badge>
            {c.classification && <Badge variant="secondary">{c.classification}</Badge>}
          </div>
          <p className="text-muted-foreground line-clamp-2 max-w-3xl">{c.narrative}</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 py-2 bg-blue-600 text-primary-foreground hover:bg-blue-700">
                <BotMessageSquare className="w-4 h-4" /> Ask Agent
            </SheetTrigger>
            <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0 flex flex-col">
              <SheetHeader className="sr-only">
                <SheetTitle>Agent Chat</SheetTitle>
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

      {/* WORKSPACE TABS */}
      <div className="flex-1 min-h-0">
        <CaseWorkspaceTabs caseId={caseId} />
      </div>
    </div>
  );
}
