export type Urgency = 'ROUTINE' | 'URGENT';
export type AccessLevel = 'VIEW' | 'DOWNLOAD';

export type AccessRequestStatus =
  | 'PENDING'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'DENIED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export type AccessItemStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'APPROVED_AS_VIEW'
  | 'DENIED'
  | 'INFO_REQUESTED';

export type PurposeCode =
  | 'ACTIVE_INVESTIGATION'
  | 'INTELLIGENCE_GATHERING'
  | 'COURT_PROCEEDINGS'
  | 'INTER_AGENCY_SHARING'
  | 'SUPERVISORY_REVIEW'
  | 'AUDIT';

export interface RequesterContext {
  id: string;
  name: string;
  badgeNumber: string;
  rank: string;
  station: string;
  department: string;
  phone: string;
  linkedCase: {
    id: string;
    caseNumber: string;
    title: string;
    classification: 'ROUTINE' | 'SENSITIVE' | 'RESTRICTED';
  };
  inquirySession?: {
    id: string;
    reason: string;
    budgetUsed: number;
    budgetRemaining: number;
    daysValid: number;
  };
}

export interface AccessRequestItemData {
  id: string;
  evidenceFileId: string;
  originalFileName: string;
  fileType: string;
  fileSize: string;
  classification: 'ROUTINE' | 'SENSITIVE' | 'RESTRICTED';
  originatingCaseId: string;
  originatingCaseNumber: string;
  requestedLevel: AccessLevel;
  status: AccessItemStatus;
  decisionReason?: string;
  decidedAt?: string;
  decidedByName?: string;
}

export interface ApprovalStepData {
  id: string;
  stepNumber: number;
  title: string;
  requiredRole: 'CASE_OWNER' | 'SUPERVISOR' | 'DUTY_OFFICER';
  approverName?: string;
  approverBadge?: string;
  decision?: 'APPROVED' | 'DENIED' | 'INFO_REQUESTED' | 'PENDING';
  decidedAt?: string;
  mfaVerifiedAt?: string;
  note?: string;
}

export interface AccessRequestData {
  id: string;
  requester: RequesterContext;
  purposeCode: PurposeCode;
  justification: string;
  urgency: Urgency;
  status: AccessRequestStatus;
  requestedAt: string;
  slaDueAt: string;
  requiresTwoApprovers: boolean;
  items: AccessRequestItemData[];
  approvalSteps: ApprovalStepData[];
  supervisorNotes?: string;
}

export interface ExpiringGrantData {
  id: string;
  userId: string;
  userName: string;
  userBadge: string;
  userStation: string;
  evidenceFileId: string;
  fileName: string;
  originatingCaseNumber: string;
  level: AccessLevel;
  expiresAt: string;
  maxViews: number;
  viewCount: number;
  maxDownloads: number;
  downloadCount: number;
  watermarkProfile: string;
  revokedAt?: string | null;
  revokedReason?: string;
}

export interface BreakGlassReviewData {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  classification: 'ROUTINE' | 'SENSITIVE' | 'RESTRICTED';
  officerName: string;
  officerBadge: string;
  officerRank: string;
  officerStation: string;
  emergencyReason: string;
  triggeredAt: string;
  expiresAt: string;
  auditRef: string;
  verdictStatus: 'AWAITING_VERDICT' | 'JUSTIFIED' | 'UNJUSTIFIED' | 'ESCALATED';
  verdictNotes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ApproverQualityMetrics {
  avgLatencyMinutes: number;
  targetSlaMinutesRoutine: number;
  targetSlaMinutesUrgent: number;
  slaAdherenceRate: number;
  approvalRate: number;
  viewDowngradeRate: number;
  denyRate: number;
  avgResponseUrgentMinutes: number;
  totalReviewedThisMonth: number;
  twoApproverAgreedRate: number;
}
