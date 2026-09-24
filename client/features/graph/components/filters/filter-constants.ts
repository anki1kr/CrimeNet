import {
  FileText,
  PhoneCall,
  CreditCard,
  Video,
  Share2,
  Database,
  Camera
} from 'lucide-react';
import type {
  GraphEdgeType,
  EvidenceSourceType
} from '../../types';

export const ALL_EDGE_TYPES: GraphEdgeType[] = [
  'CALL_RECORD',
  'TRANSACTION',
  'CO_OCCURRENCE',
  'FAMILY_OR_ASSOCIATE',
  'OWNERSHIP',
  'PHYSICAL_PROXIMITY',
  'PREDICTED_LINK'
];

export const ALL_EVIDENCE_TYPES: Array<{
  type: EvidenceSourceType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'FIR', label: 'FIR Compl.', icon: FileText },
  { type: 'CDR', label: 'CDR Telco', icon: PhoneCall },
  { type: 'BANK_STATEMENT', label: 'Bank Stmt', icon: CreditCard },
  { type: 'SURVEILLANCE', label: 'CCTV Video', icon: Video },
  { type: 'SOCIAL_MEDIA', label: 'OSINT Chat', icon: Share2 },
  { type: 'CRIMINAL_DB', label: 'CCTNS DB', icon: Database },
  { type: 'PHOTO', label: 'Bio Photo', icon: Camera }
];

export interface GraphFiltersInternalState {
  edgeTypes: GraphEdgeType[];
  minConfidence: number;
  sourceEvidenceTypes: EvidenceSourceType[];
  dateRange: { start: string; end: string };
  communityId: string;
  onlyVerified: boolean;
  searchQuery: string;
}

export const DEFAULT_FILTER_STATE: GraphFiltersInternalState = {
  edgeTypes: [...ALL_EDGE_TYPES],
  minConfidence: 50,
  sourceEvidenceTypes: ['FIR', 'CDR', 'BANK_STATEMENT', 'SURVEILLANCE', 'CRIMINAL_DB'],
  dateRange: { start: '', end: '' },
  communityId: 'all',
  onlyVerified: false,
  searchQuery: ''
};
