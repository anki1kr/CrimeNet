import type {
  AccessRequestData,
  BreakGlassReviewData,
  ExpiringGrantData,
} from '@/features/security/components/approvals/types';

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const item = (id: string, over: Partial<AccessRequestData['items'][number]> = {}): AccessRequestData['items'][number] => ({
  id,
  evidenceFileId: `file-${id}`,
  originalFileName: `${id}.mp4`,
  mimeType: 'video/mp4',
  sizeBytes: 2_500_000,
  classification: 'SENSITIVE',
  originatingCase: { id: 'case-origin', firNumber: 'FIR-2024-KA-0700', firYear: 2024 },
  requestedLevel: 'DOWNLOAD',
  status: 'PENDING',
  decisionReason: null,
  decidedAt: null,
  decidedByName: null,
  ...over,
});

export const requests: AccessRequestData[] = [
  {
    id: 'req-urgent-001',
    purposeCode: 'ACTIVE_INVESTIGATION',
    justification: 'Suspect movement must be matched against stairwell footage.',
    urgency: 'URGENT',
    status: 'PENDING',
    requestedAt: inMinutes(-5),
    slaDueAt: inMinutes(5),
    requiresTwoApprovers: true,
    requester: { id: 'u1', name: 'Insp. Vikram Sharma', role: 'INSPECTOR', stationName: 'Indiranagar' },
    linkedCase: {
      id: 'case-1',
      firNumber: 'FIR-2024-KA-0912',
      firYear: 2024,
      offenseType: 'Armed robbery',
      classification: 'SENSITIVE',
    },
    items: [item('item-001'), item('item-002', { requestedLevel: 'VIEW' })],
    decisions: [],
  },
  {
    id: 'req-routine-002',
    purposeCode: 'COURT_PROCEEDINGS',
    justification: 'Certified copy needed for the charge sheet hearing.',
    urgency: 'ROUTINE',
    status: 'IN_REVIEW',
    requestedAt: inMinutes(-30),
    slaDueAt: inMinutes(90),
    requiresTwoApprovers: false,
    requester: { id: 'u2', name: 'Insp. Rajesh Nair', role: 'INSPECTOR', stationName: null },
    linkedCase: {
      id: 'case-2',
      firNumber: 'FIR-2024-KA-0455',
      firYear: 2024,
      offenseType: 'Fraud',
      classification: 'ROUTINE',
    },
    items: [item('item-003')],
    decisions: [],
  },
];

export const grant: ExpiringGrantData = {
  id: 'grant-001',
  level: 'VIEW',
  expiresAt: inMinutes(30),
  maxViews: 100,
  viewCount: 4,
  maxDownloads: 5,
  downloadCount: 0,
  watermarkProfile: null,
  holder: { id: 'u3', name: 'Insp. P. K. Menon', stationName: 'Koramangala' },
  evidenceFileId: 'file-g',
  fileName: 'Safehouse_Stairwell_CCTV_Angle2.mp4',
  originatingCase: { id: 'case-3', firNumber: 'FIR-2024-KA-0333', firYear: 2024 },
};

export const breakGlassReview: BreakGlassReviewData = {
  id: 'bg-001',
  reason: 'Abduction in progress, location history needed immediately.',
  createdAt: inMinutes(-60),
  expiresAt: inMinutes(180),
  reviewedAt: null,
  reviewVerdict: null,
  overdue: false,
  officer: { name: 'Sub-Insp. Arjun Rao', stationName: 'Whitefield' },
  case: { firNumber: 'FIR-2024-KA-0901', firYear: 2024, classification: 'RESTRICTED' },
};
