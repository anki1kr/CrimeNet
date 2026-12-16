"use client";

import React, { useState } from 'react';
import { AlertCircle, Check, Loader2, UploadCloud } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { SOURCE_TYPES, useUploadEvidence } from '../../api/evidence';

interface Entry {
  key: string;
  name: string;
  size: number;
  state: 'sending' | 'accepted' | 'failed';
  note?: string;
}

export function UploadWizard({ caseId }: { caseId: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [sourceType, setSourceType] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const upload = useUploadEvidence(caseId);

  const update = (key: string, change: Partial<Entry>) =>
    setEntries((prev) => prev.map((e) => (e.key === key ? { ...e, ...change } : e)));

  async function send(files: File[]) {
    for (const file of files) {
      const key = `${file.name}-${file.size}-${Date.now()}-${Math.random()}`;
      setEntries((prev) => [...prev, { key, name: file.name, size: file.size, state: 'sending' }]);
      try {
        const accepted = await upload.mutateAsync({ file, sourceType: sourceType || undefined });
        update(key, { state: 'accepted', note: `Received. Status: ${accepted.status.replace(/_/g, ' ').toLowerCase()}` });
      } catch (error) {
        update(key, { state: 'failed', note: error instanceof Error ? error.message : 'Upload failed.' });
      }
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="evidence-source-type" className="text-sm font-medium">Type of record</label>
        <select
          id="evidence-source-type"
          value={sourceType}
          onChange={(e) => setSourceType(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="">Not specified</option>
          {SOURCE_TYPES.map((type) => (
            <option key={type} value={type}>{type.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      <label
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-6 text-center focus-within:border-primary ${
          isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void send(Array.from(e.dataTransfer.files));
        }}
      >
        <UploadCloud className="h-8 w-8 text-muted-foreground" />
        <span className="font-medium">Choose evidence files or drop them here</span>
        <span className="text-xs text-muted-foreground">PDF, images, Word documents and CSV</span>
        <input
          type="file"
          multiple
          className="sr-only"
          aria-label="Evidence files"
          onChange={(e) => {
            void send(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </label>

      {entries.map((entry) => (
        <Card key={entry.key}>
          <CardContent className="flex items-start gap-3 p-3">
            {entry.state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {entry.state === 'accepted' ? <Check className="h-4 w-4 text-verified" /> : null}
            {entry.state === 'failed' ? <AlertCircle className="h-4 w-4 text-destructive" /> : null}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{entry.name}</p>
              <p className={`text-xs ${entry.state === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>
                {entry.note ?? 'Sending...'}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">{(entry.size / 1024 / 1024).toFixed(2)} MB</span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
