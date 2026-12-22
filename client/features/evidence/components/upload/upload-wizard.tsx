"use client";

import React, { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { SOURCE_LABEL, SOURCE_TYPES, useUploadEvidence, type SourceType, type Uploaded } from '../../api/evidence';
import { UploadEntry, type Entry } from './upload-entry';

/** What the answer means. An infected or repeated file must never read like a new one. */
function outcome(uploaded: Uploaded): Pick<Entry, 'state' | 'note'> {
  const status = uploaded.status.replace(/_/g, ' ').toLowerCase();
  if (uploaded.status === 'QUARANTINED') {
    return { state: 'quarantined', note: 'Quarantined: the virus scanner flagged this file. It will not be opened or processed.' };
  }
  if (uploaded.duplicate) {
    return { state: 'duplicate', note: `Already on this case. No second copy was added. Status: ${status}` };
  }
  return { state: 'accepted', note: `Received. Status: ${status}` };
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
      setEntries((prev) => [...prev, { key, file, state: 'sending' }]);
      try {
        const uploaded = await upload.mutateAsync({ file, sourceType: sourceType || undefined });
        update(key, { ...outcome(uploaded), uploaded });
      } catch (error) {
        update(key, { state: 'failed', note: error instanceof Error ? error.message : 'Upload failed.' });
      }
    }
  }

  // Sending the same file again with a type records it on the file already stored.
  async function confirmType(entry: Entry, type: SourceType) {
    const answer = await upload.mutateAsync({ file: entry.file, sourceType: type });
    if (!answer.sourceType) throw new Error('The server did not record the type.');
    update(entry.key, { uploaded: { ...entry.uploaded!, sourceType: answer.sourceType } });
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
            <option key={type} value={type}>{SOURCE_LABEL[type]}</option>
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
        <span className="text-xs text-muted-foreground">PDF, images, Word documents, CSV and JSON exports</span>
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
        <UploadEntry key={entry.key} entry={entry} onConfirmType={(type) => confirmType(entry, type)} />
      ))}
    </div>
  );
}
