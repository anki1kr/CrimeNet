import type { GraphEdge as ReagraphEdge, GraphNode as ReagraphNode, LayoutTypes } from 'reagraph';

export type EntityType = 'Person' | 'Phone' | 'BankAccount' | 'Vehicle' | 'Location' | 'Evidence';

export type GraphEntityType =
  | 'PERSON'
  | 'PHONE'
  | 'BANK_ACCOUNT'
  | 'VEHICLE'
  | 'LOCATION';

export type SourceReliabilityTier =
  | 'CORROBORATED'
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'UNVERIFIED';

export type GraphEdgeType =
  | 'CALL_RECORD'
  | 'TRANSACTION'
  | 'CO_OCCURRENCE'
  | 'FAMILY_OR_ASSOCIATE'
  | 'OWNERSHIP'
  | 'PHYSICAL_PROXIMITY'
  | 'PREDICTED_LINK';

export type EvidenceSourceType =
  | 'FIR'
  | 'CDR'
  | 'BANK_STATEMENT'
  | 'SURVEILLANCE'
  | 'SOCIAL_MEDIA'
  | 'CRIMINAL_DB'
  | 'PHOTO';

export interface GraphCommunity {
  id: string;
  name: string;
  color: string;
  size?: number;
  density?: number;
  nodeCount?: number;
  description?: string;
}

export interface GraphFilterState {
  timeRange?: [number, number] | [string, string];
  dateRange?: [Date | null, Date | null] | { start?: string; end?: string } | null;
  minConfidence: number;
  minWeight?: number;
  edgeTypes: GraphEdgeType[];
  evidenceSources?: EvidenceSourceType[];
  sourceEvidenceTypes?: EvidenceSourceType[];
  reliabilityTiers?: SourceReliabilityTier[];
  selectedCommunities?: string[];
  communityId?: string | null;
  onlyVerified?: boolean;
  hidePredictedLinks?: boolean;
  hideUnverifiedRaw?: boolean;
  searchQuery?: string;
}

export interface EntityIdentifier {
  key: string;
  label: string;
  value: string;
  isSensitive?: boolean;
  verified?: boolean;
}

export interface EntityTimelineEvent {
  id: string;
  title: string;
  type: string;
  occurredAt: string | Date;
  reliability?: SourceReliabilityTier;
  description?: string;
  amount?: number;
  currency?: string;
  counterpartLabel?: string;
  counterpartId?: string;
  location?: string;
  provenanceId?: string;
}

export type GraphTimelineEvent = EntityTimelineEvent;

export interface EntityProvenance {
  id: string;
  sourceType: string;
  fileName: string;
  sha256Hash: string;
  reliability?: SourceReliabilityTier;
  date?: string;
  ledgerTxId?: string;
  extractedSnippet?: string;
  evidenceFileId?: string;
  confidenceScore?: number;
  uploadedAt?: string;
}

export type GraphProvenance = EntityProvenance;

export interface GraphInspectorEntity {
  id: string;
  label: string;
  type: GraphEntityType | EntityType;
  subLabel?: string;
  status?: string;
  riskScore?: number;
  confidenceScore?: number;
  reliabilityTier?: SourceReliabilityTier;
  identifiers: EntityIdentifier[];
  notes?: string[];
  timelineEvents: EntityTimelineEvent[];
  timeline?: EntityTimelineEvent[];
  provenance: EntityProvenance[];
  identitySource?: string;
  isMinor?: boolean;
  centralityScore?: number;
  communityId?: string;
  attributes?: Record<string, any>;
  data?: any;
}

export interface GraphInspectorEdge {
  id: string;
  source: string;
  target: string;
  sourceLabel?: string;
  targetLabel?: string;
  label: string;
  type: GraphEdgeType | string;
  confidenceScore: number;
  occurredAt?: string | Date;
  reliability?: SourceReliabilityTier;
  provenance?: {
    fileName: string;
    sha256Hash: string;
    [key: string]: any;
  };
  data?: any;
}

export interface EntityNodeData {
  type: EntityType;
  title: string;
  subtitle?: string;
  status?: string;
  confidence?: number;
  riskScore?: number;
  centrality?: number;
  clusterId?: string;
  details?: Record<string, string | number | boolean | null | undefined>;
}

export type CrimeGraphNode = ReagraphNode & {
  data?: EntityNodeData;
};

export interface CrimeGraphEdgeData {
  relationship: string;
  confidence?: number;
  weight?: number;
  details?: string;
  transactionAmount?: string;
  callCount?: number;
}

export type CrimeGraphEdge = ReagraphEdge & {
  data?: CrimeGraphEdgeData;
};

export const ENTITY_COLORS: Record<EntityType, string> = {
  Person: '#3B82F6',      // Electric Blue
  Phone: '#10B981',       // Emerald Green
  BankAccount: '#F59E0B', // Amber Gold
  Vehicle: '#EF4444',     // Crimson Red
  Location: '#8B5CF6',    // Royal Purple
  Evidence: '#06B6D4',    // Cyan Teal
};

export const ENTITY_SIZES: Record<EntityType, number> = {
  Person: 18,
  Phone: 13,
  BankAccount: 17,
  Vehicle: 16,
  Location: 15,
  Evidence: 15,
};

export const ENTITY_BADGES: Record<EntityType, string> = {
  Person: 'PRS',
  Phone: 'TEL',
  BankAccount: 'ACC',
  Vehicle: 'VEH',
  Location: 'LOC',
  Evidence: 'EVD',
};

// SVG data URIs for WebGL sprite textures in reagraph
export const ENTITY_ICONS: Record<EntityType, string> = {
  Person: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
  )}`,
  Phone: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/></svg>`
  )}`,
  BankAccount: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>`
  )}`,
  Vehicle: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`
  )}`,
  Location: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`
  )}`,
  Evidence: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/></svg>`
  )}`,
};

export interface LayoutOption {
  id: LayoutTypes;
  label: string;
  description: string;
  iconName: 'Network' | 'Orbit' | 'GitFork' | 'Layers' | 'CircleDot' | 'Spline';
}

export const GRAPH_LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: 'forceDirected2d',
    label: 'Force-Directed (2D)',
    description: 'Organic physics layout clustering connected entities',
    iconName: 'Network',
  },
  {
    id: 'forceDirected3d',
    label: 'Force-Directed (3D)',
    description: 'Immersive 3D orbital cloud with depth navigation',
    iconName: 'Orbit',
  },
  {
    id: 'concentric2d',
    label: 'Concentric Rings',
    description: 'Centrality rings radiating outward from key suspects',
    iconName: 'CircleDot',
  },
  {
    id: 'circular2d',
    label: 'Circular Ring',
    description: 'Perimeter topology for chord and cluster analysis',
    iconName: 'Spline',
  },
  {
    id: 'treeTd2d',
    label: 'Hierarchical (Tree)',
    description: 'Top-down syndicate chain of command structure',
    iconName: 'GitFork',
  },
  {
    id: 'radialOut2d',
    label: 'Radial Outward',
    description: 'Direct relationship rays branching from anchor node',
    iconName: 'Layers',
  },
];
