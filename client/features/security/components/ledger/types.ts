export type ObjectCategory = 'all' | 'evidence' | 'checkpoint' | 'export' | 'warrant';

export interface MerkleProofStep {
  hash: string;
  direction: 'left' | 'right';
  level: number;
}

export interface AnchoredObject {
  seq: number;
  id: string;
  type: string;
  category: 'evidence' | 'checkpoint' | 'export' | 'warrant';
  resourceType: string;
  resourceId: string;
  title: string;
  payloadHash: string;
  entryHash: string;
  prevHash: string;
  signature: string;
  signerKeyId: string;
  createdAt: string;
  verified: boolean;
  caseId?: string;
  checkpointRoot?: string;
  merkleProof?: MerkleProofStep[];
}

export interface ChainStatusReport {
  intact: boolean;
  checkedCount: number;
  timestamp: string;
}
