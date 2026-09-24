"use client";

import React, { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Clock, Flame } from 'lucide-react';
import type { Urgency } from './types';

interface SlaCountdownProps {
  slaDueAt: string;
  urgency: Urgency;
  className?: string;
  compact?: boolean;
}

export function SlaCountdown({
  slaDueAt,
  urgency,
  className = '',
  compact = false,
}: SlaCountdownProps) {
  const [timeLeftMs, setTimeLeftMs] = useState<number>(() => {
    return new Date(slaDueAt).getTime() - Date.now();
  });

  useEffect(() => {
    const update = () => {
      setTimeLeftMs(new Date(slaDueAt).getTime() - Date.now());
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [slaDueAt]);

  const isBreached = timeLeftMs <= 0;
  const absSeconds = Math.floor(Math.abs(timeLeftMs) / 1000);
  const minutes = Math.floor(absSeconds / 60);
  const seconds = absSeconds % 60;

  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isUrgent = urgency === 'URGENT';
  const isImminent = !isBreached && timeLeftMs <= 5 * 60 * 1000;
  const isWarning = !isBreached && timeLeftMs <= 15 * 60 * 1000;

  if (isBreached) {
    return (
      <Badge
        variant="destructive"
        className={`flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider animate-pulse bg-red-600 text-white border-red-700 shadow-sm ${className}`}
      >
        <AlertCircle className="w-3.5 h-3.5" />
        <span>SLA BREACHED +{formattedTime}</span>
      </Badge>
    );
  }

  if (isImminent || isUrgent) {
    return (
      <Badge
        variant="destructive"
        className={`flex items-center gap-1.5 font-mono text-xs font-medium ${
          isImminent
            ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/40 dark:border-red-500/30'
            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 dark:border-amber-500/30'
        } ${className}`}
      >
        {isImminent ? (
          <Flame className="w-3.5 h-3.5 text-red-600 animate-bounce" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-amber-600" />
        )}
        <span>
          {compact ? '' : 'SLA: '}
          {formattedTime} remaining
        </span>
      </Badge>
    );
  }

  if (isWarning) {
    return (
      <Badge
        variant="outline"
        className={`flex items-center gap-1.5 font-mono text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 ${className}`}
      >
        <Clock className="w-3.5 h-3.5" />
        <span>
          {compact ? '' : 'SLA: '}
          {formattedTime} left
        </span>
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={`flex items-center gap-1.5 font-mono text-xs font-medium text-muted-foreground bg-muted/40 border-border ${className}`}
    >
      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
      <span>
        {compact ? '' : 'SLA: '}
        {formattedTime} left
      </span>
    </Badge>
  );
}
