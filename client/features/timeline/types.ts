// @ts-nocheck
/**
 * Case Timeline Types & Domain Definitions
 * Timestamps stored in UTC, displayed in IST (Asia/Kolkata, UTC+5:30)
 */

export type TimelineZoomLevel = 'day' | 'hour' | 'minute';

export type TimelineEventType =
  | 'call'
  | 'transaction'
  | 'evidence_upload'
  | 'note'
  | 'decision'
  | 'location';

export type SourceReliabilityTier = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface TimelineProvenance {
  sourceType: string;
  sourceId?: string;
  fileName?: string;
  sha256Hash?: string;
  confidenceScore?: number;
  extractedBy?: string;
  verified?: boolean;
  ledgerTxId?: string;
  uploadedAt?: string | Date;
}

export interface TimelineEntity {
  id: string;
  name: string;
  role?: string;
  type?: 'person' | 'organization' | 'vehicle' | 'account' | 'phone';
}

export interface TimelineLocation {
  lat?: number;
  lng?: number;
  address?: string;
  cellTowerId?: string;
  azimuth?: number;
}

export interface TimelineEvent {
  id: string;
  caseId?: string;
  type: TimelineEventType;
  title: string;
  timestamp: string | Date;
  endTimestamp?: string | Date;
  summary?: string;
  details?: Record<string, any>;
  reliability?: SourceReliabilityTier | 'HIGH' | 'MEDIUM' | 'LOW';
  provenance?: TimelineProvenance;
  entities?: TimelineEntity[];
  tags?: string[];
  severity?: 'critical' | 'high' | 'medium' | 'low' | 'info';
  location?: TimelineLocation;
}

export interface TimelineGap {
  id: string;
  from: Date;
  to: Date;
  durationMs: number;
  label?: string;
  reason?: string;
  eventType?: TimelineEventType;
  detected?: boolean;
  severity?: 'critical' | 'warning' | 'info';
}

export interface TimelineFilterState {
  types: TimelineEventType[];
  searchQuery: string;
  brushRange: [Date, Date] | null;
  zoom: TimelineZoomLevel;
  minReliability?: string;
  showGaps: boolean;
}

export const TIMELINE_TYPE_CONFIG: Record<
  TimelineEventType,
  {
    label: string;
    description: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    borderColor: string;
  }
> = {
  call: {
    label: 'Calls & CDR',
    description: 'Telephony, CDR records, SMS exchanges, and tower hops',
    color: '#3b82f6',
    badgeBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    badgeText: 'text-blue-600 dark:text-blue-400',
    borderColor: 'border-blue-500/30'
  },
  transaction: {
    label: 'Transactions',
    description: 'Financial wire transfers, bank statements, hawala & crypto flows',
    color: '#10b981',
    badgeBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    badgeText: 'text-emerald-600 dark:text-emerald-400',
    borderColor: 'border-emerald-500/30'
  },
  evidence_upload: {
    label: 'Evidence Uploads',
    description: 'Digital forensics images, seized materials, document scans',
    color: '#f59e0b',
    badgeBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    badgeText: 'text-amber-600 dark:text-amber-400',
    borderColor: 'border-amber-500/30'
  },
  note: {
    label: 'Notes & Logs',
    description: 'Investigator notes, field observation records, surveillance logs',
    color: '#8b5cf6',
    badgeBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    badgeText: 'text-purple-600 dark:text-purple-400',
    borderColor: 'border-purple-500/30'
  },
  decision: {
    label: 'Decisions',
    description: 'Arrest warrants, case stage updates, supervisor approvals',
    color: '#ef4444',
    badgeBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    badgeText: 'text-rose-600 dark:text-rose-400',
    borderColor: 'border-rose-500/30'
  },
  location: {
    label: 'Locations & Pings',
    description: 'Cell tower pings, GPS waypoint traces, suspect sightings',
    color: '#06b6d4',
    badgeBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    badgeText: 'text-cyan-600 dark:text-cyan-400',
    borderColor: 'border-cyan-500/30'
  }
};

/** Format date/time to IST (Asia/Kolkata, UTC+5:30) */
export function formatTimelineIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d = typeof isoOrDate === 'number' || typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return (
      d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }) + ' IST'
    );
  } catch {
    return String(isoOrDate);
  }
}

export function formatTimelineDateIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d = typeof isoOrDate === 'number' || typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(isoOrDate);
  }
}

export function formatTimelineTimeIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d = typeof isoOrDate === 'number' || typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(isoOrDate);
  }
}
