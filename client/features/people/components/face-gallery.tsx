"use client";

import React from 'react';
import { ScanFace } from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import type { FaceRecord } from '../api/types';

const percent = (value: number) => `${Math.round(value * 100)}%`;

export function FaceGallery({ faces }: { faces: FaceRecord[] }) {
  if (faces.length === 0) {
    return <EmptyState title="No face records" description="No face record is linked to this person in cases you can read." />;
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-foreground/60">Image preview and match review are not available on this screen yet.</p>
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {faces.map((face) => (
          <li key={face.id} className="space-y-2 rounded-xl border border-foreground/15 bg-background p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <ScanFace className="w-5 h-5 text-foreground/50" />
              <StatusPill status={face.status === 'CONFIRMED' ? 'success' : 'warning'} label={face.status} />
            </div>
            <p className="truncate font-medium text-foreground">{face.fileName}</p>
            <p className="text-foreground/60">
              {face.sourceKind.replaceAll('_', ' ')} · added {face.createdAt.slice(0, 10)}
            </p>
            <p className="text-foreground/60">
              Detector confidence {percent(face.detectorConfidence)}
              {face.qualityScore !== null ? ` · quality ${percent(face.qualityScore)}` : ''}
              {face.restored ? ' · restored image' : ''}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default FaceGallery;
