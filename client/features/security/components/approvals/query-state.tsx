"use client";

import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
    >
      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="h-7 text-xs">
          Retry
        </Button>
      )}
    </div>
  );
}

export function PlainNotice({ title, detail }: { title: string; detail?: string }) {
  return (
    <Card className="p-8 text-center border-dashed">
      <h3 className="font-semibold text-sm">{title}</h3>
      {detail && <p className="text-xs text-muted-foreground mt-1">{detail}</p>}
    </Card>
  );
}
