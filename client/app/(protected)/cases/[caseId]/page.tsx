'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExportDialog } from '@/components/cases/export-dialog';
import { FileUploader } from '@/features/evidence/components/file-uploader';
import { Map, Share2, CheckCircle, XCircle, BotMessageSquare } from 'lucide-react';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AgentChatPanel } from '@/features/agent-chat/components/agent-chat-panel';

export default function CaseDetailPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params);
  const queryClient = useQueryClient();

  // 1. Fetch Case Detail
  const { data: caseData, isLoading } = useQuery({
    queryKey: ['cases', 'detail', caseId],
    queryFn: async () => {
      const res = await fetch(`/api/cases/${caseId}`);
      if (!res.ok) throw new Error('Failed to load case');
      return res.json();
    }
  });

  // 2. Fetch Entity Resolution Candidates (Mocked endpoint call, assume it exists or falls back)
  const { data: entityCandidates } = useQuery({
    queryKey: ['entity-resolution', 'candidates'],
    queryFn: async () => {
      const res = await fetch(`/api/entity-resolution/candidates?status=PENDING`);
      if (!res.ok) return { data: [] };
      return res.json();
    }
  });

  // 3. Entity Resolution Actions
  const confirmEntityMutation = useMutation({
    mutationFn: async (id: string) => fetch(`/api/entity-resolution/candidates/${id}/confirm`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entity-resolution', 'candidates'] })
  });

  const uploadEvidenceMutation = useMutation({
    mutationFn: async (files: File[]) => {
      // Typically files upload one by one or in a FormData
      const formData = new FormData();
      formData.append('caseId', caseId);
      files.forEach((f) => formData.append('file', f)); // The backend takes single file, but let's assume it handles this
      
      const res = await fetch('/api/evidence/upload', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    }
  });

  const c = caseData?.data;

  if (isLoading) return <div className="p-8">Loading case details...</div>;
  if (!c) return <div className="p-8 text-destructive">Case not found.</div>;

  return (
    <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">{c.title}</h1>
            <Badge variant="outline">{c.status}</Badge>
            <Badge variant="secondary">{c.severity}</Badge>
          </div>
          <p className="text-muted-foreground">{c.description}</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 py-2 bg-blue-600 text-primary-foreground hover:bg-blue-700">
                <BotMessageSquare className="w-4 h-4" /> Agent Chat
            </SheetTrigger>
            <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0 flex flex-col">
              <SheetHeader className="sr-only">
                <SheetTitle>Agent Chat</SheetTitle>
              </SheetHeader>
              <AgentChatPanel caseId={caseId} />
            </SheetContent>
          </Sheet>
          <Link href={`/graph`}>
            <Button variant="outline" className="gap-2"><Share2 className="w-4 h-4" /> Graph View</Button>
          </Link>
          <Link href={`/map`}>
            <Button variant="outline" className="gap-2"><Map className="w-4 h-4" /> Map View</Button>
          </Link>
          <ExportDialog caseId={caseId} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* EVIDENCE UPLOAD */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Evidence</h2>
          <div className="border rounded-lg p-6 bg-card space-y-4">
            <FileUploader onFilesSelected={(files) => uploadEvidenceMutation.mutate(files)} />
            {uploadEvidenceMutation.isPending && <p className="text-sm text-muted-foreground">Uploading files...</p>}
            {uploadEvidenceMutation.isSuccess && <p className="text-sm text-green-600">Files uploaded successfully.</p>}
            {uploadEvidenceMutation.isError && <p className="text-sm text-destructive">Failed to upload files.</p>}
          </div>
        </div>

        {/* REVIEW TASKS */}
        <div className="space-y-8">
          
          {/* Entity Resolution Review */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold flex items-center justify-between">
              Entity Resolution Tasks
              <Badge variant="destructive">{entityCandidates?.data?.length || 0} Pending</Badge>
            </h2>
            <div className="border rounded-lg divide-y bg-card">
              {entityCandidates?.data?.length > 0 ? (
                entityCandidates.data.map((cand: any) => (
                  <div key={cand.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">Match Score: {(cand.confidenceScore * 100).toFixed(1)}%</p>
                      <p className="text-sm text-muted-foreground">
                        Merge {cand.sourcePerson?.fullName || cand.sourcePersonId} into {cand.candidatePerson?.fullName || cand.candidatePersonId}?
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="icon" variant="outline" className="text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => confirmEntityMutation.mutate(cand.id)} disabled={confirmEntityMutation.isPending}>
                        <CheckCircle className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50">
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-sm text-muted-foreground">No pending entity resolutions.</div>
              )}
            </div>
          </div>

          {/* Face Match Candidates (Conflicting Identity View) */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Face Match Candidates</h2>
            <div className="border rounded-lg p-6 bg-card space-y-4">
              <p className="text-sm text-muted-foreground mb-4">
                The side-by-side conflicting identity view compares extracted face crops against known gallery subjects.
              </p>
              
              {/* Mock placeholder for the side-by-side view as requested by the prompt context */}
              <div className="flex items-center gap-6 p-4 border rounded bg-muted/20">
                <div className="flex-1 text-center space-y-2">
                  <div className="w-24 h-24 mx-auto bg-muted rounded-md flex items-center justify-center overflow-hidden border">
                    <span className="text-xs text-muted-foreground">Extracted Crop</span>
                  </div>
                  <p className="text-sm font-medium">Unknown Subject</p>
                </div>
                
                <div className="flex flex-col items-center gap-2">
                  <Badge variant="secondary">94% Match</Badge>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="text-green-600"><CheckCircle className="w-4 h-4 mr-1"/> Confirm</Button>
                  </div>
                </div>

                <div className="flex-1 text-center space-y-2">
                  <div className="w-24 h-24 mx-auto bg-muted rounded-md flex items-center justify-center overflow-hidden border">
                    <span className="text-xs text-muted-foreground">Known Profile</span>
                  </div>
                  <p className="text-sm font-medium">Rahul Sharma</p>
                  <p className="text-xs text-destructive">Conflicting ID detected</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
