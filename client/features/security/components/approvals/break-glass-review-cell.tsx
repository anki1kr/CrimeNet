"use client";

import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { BreakGlassReviewData } from './types';

type Verdict = NonNullable<BreakGlassReviewData['reviewVerdict']>;

const LABELS: Record<Verdict, string> = {
  LEGITIMATE: 'Legitimate',
  QUESTIONABLE: 'Questionable',
  ESCALATE: 'Escalate',
};

interface ReviewCellProps {
  entry: BreakGlassReviewData;
  onReview?: (id: string, verdict: Verdict, reason: string) => Promise<boolean>;
}

export function ReviewCell({ entry, onReview }: ReviewCellProps) {
  const [verdict, setVerdict] = useState<Verdict>('LEGITIMATE');
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (entry.reviewVerdict) {
    return <Badge variant="outline">{LABELS[entry.reviewVerdict]}</Badge>;
  }

  const overdue = entry.overdue ? <Badge variant="destructive">Review overdue</Badge> : null;
  if (!onReview) return overdue ?? <span className="text-muted-foreground">Awaiting review</span>;

  const submit = async () => {
    setIsSaving(true);
    await onReview(entry.id, verdict, reason.trim());
    setIsSaving(false);
  };

  return (
    <div className="flex min-w-[220px] flex-col gap-1.5">
      {overdue}
      <NativeSelect aria-label="Verdict" value={verdict} onChange={(event) => setVerdict(event.target.value as Verdict)}>
        {(Object.keys(LABELS) as Verdict[]).map((value) => (
          <NativeSelectOption key={value} value={value}>{LABELS[value]}</NativeSelectOption>
        ))}
      </NativeSelect>
      <Input aria-label="Reason for the verdict" placeholder="Reason" value={reason} onChange={(event) => setReason(event.target.value)} />
      <Button size="sm" disabled={isSaving || reason.trim().length < 5} onClick={() => void submit()}>
        Record verdict
      </Button>
    </div>
  );
}
