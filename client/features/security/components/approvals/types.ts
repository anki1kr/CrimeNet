import type { components } from '@/lib/api/generated-types';

export type AccessRequestData = components['schemas']['AccessRequestView'];
export type AccessRequestItemData = AccessRequestData['items'][number];
export type ApprovalDecisionData = AccessRequestData['decisions'][number];
export type ExpiringGrantData = components['schemas']['AccessGrantView'];

export type Urgency = AccessRequestData['urgency'];
export type AccessItemStatus = AccessRequestItemData['status'];
export type AccessDecision = Exclude<AccessItemStatus, 'PENDING'>;

export interface ItemDecisionInput {
  decision: AccessDecision;
  reason?: string;
}

/**
 * The columns a break-glass grant has. No server route returns these yet, so
 * there is no generated type for them.
 */
export interface BreakGlassReviewData {
  id: string;
  reason: string;
  createdAt: string;
  expiresAt: string;
  reviewedAt: string | null;
  reviewVerdict: 'LEGITIMATE' | 'QUESTIONABLE' | 'ESCALATE' | null;
  overdue: boolean;
  officer: { name: string; stationName: string | null };
  case: { firNumber: string; firYear: number; classification: 'ROUTINE' | 'SENSITIVE' | 'RESTRICTED' };
}

/** `null` means the server does not provide the number. */
export interface ApproverQualityMetrics {
  avgLatencyMinutes: number | null;
  targetSlaMinutesRoutine: number | null;
  targetSlaMinutesUrgent: number | null;
  slaAdherenceRate: number | null;
  approvalRate: number | null;
  viewDowngradeRate: number | null;
  denyRate: number | null;
  avgResponseUrgentMinutes: number | null;
  totalReviewedThisMonth: number | null;
  twoApproverAgreedRate: number | null;
}
