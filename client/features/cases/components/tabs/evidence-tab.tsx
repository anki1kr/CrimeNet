'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileUploader } from '@/features/evidence/components/file-uploader';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';

export function EvidenceTab({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // We query existing evidence for this case
  const { data: evidenceList } = useQuery({
    queryKey: ['evidence', caseId],
    queryFn: async () => {
      // Stub endpoint - assuming we have GET /api/evidence?caseId=
      const res = await fetch(`/api/evidence?caseId=${caseId}`);
      if (!res.ok) return { data: [] };
      return res.json();
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('caseId', caseId);
      formData.append('file', file);
      // Ensure sourceType is sent, as requested by P23 bug report
      formData.append('sourceType', 'CDR'); 
      
      const res = await fetch('/api/evidence', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evidence', caseId] });
    }
  });

  const handleUploadAll = () => {
    selectedFiles.forEach(file => uploadMutation.mutate(file));
    setSelectedFiles([]);
  };

  const evidenceData = (evidenceList as any)?.data || [];

  return (
    <div className="space-y-6 p-4">
      <div className="border rounded-lg p-6 bg-card space-y-4">
        <h3 className="font-semibold text-lg">Upload Evidence</h3>
        <FileUploader onFilesSelected={(files) => setSelectedFiles(prev => [...prev, ...files])} />
        
        {selectedFiles.length > 0 && (
          <div className="space-y-2 mt-4">
            <h4 className="font-medium">Selected Files:</h4>
            <ul className="text-sm space-y-1">
              {selectedFiles.map((f, i) => (
                <li key={i}>{f.name} - {(f.size / 1024 / 1024).toFixed(2)} MB</li>
              ))}
            </ul>
            <Button onClick={handleUploadAll} disabled={uploadMutation.isPending}>
              {uploadMutation.isPending ? 'Uploading...' : 'Upload All'}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h3 className="font-semibold text-lg">Case Evidence</h3>
        {evidenceData.length > 0 ? (
          <div className="grid gap-2">
            {evidenceData.map((e: any) => (
              <div key={e.id} className="p-3 border rounded flex justify-between items-center bg-card">
                <div>
                  <p className="font-medium">{e.fileName || e.originalFilename}</p>
                  <p className="text-sm text-muted-foreground">{e.status}</p>
                </div>
                <div className="text-xs text-muted-foreground">
                  <TimelinePreview id={e.id} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No evidence uploaded yet.</p>
        )}
      </div>
    </div>
  );
}

function TimelinePreview({ id }: { id: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['evidence', 'timeline', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/evidence/{id}/timeline', { params: { path: { id } } }) as any;
      if (res.error) throw res.error;
      return res.data;
    }
  });
  
  if (isLoading) return <span>Loading timeline...</span>;
  const stages = (data as any)?.data?.stages || [];
  return (
    <div className="flex gap-1">
      {stages.map((s: any, i: number) => (
        <span key={i} className={`px-2 py-0.5 rounded ${s.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-gray-100'}`}>
          {s.name}
        </span>
      ))}
    </div>
  );
}
