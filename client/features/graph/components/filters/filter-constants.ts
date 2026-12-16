import type { GraphEdgeType } from '../../types';

/** Only the link kinds the case graph API can return. */
export const ALL_EDGE_TYPES: GraphEdgeType[] = ['CALL_RECORD', 'TRANSACTION', 'PREDICTED_LINK'];

export interface GraphFiltersInternalState {
  edgeTypes: GraphEdgeType[];
  minConfidence: number;
  communityId: string;
  onlyVerified: boolean;
  searchQuery: string;
}

export const DEFAULT_FILTER_STATE: GraphFiltersInternalState = {
  edgeTypes: [...ALL_EDGE_TYPES],
  minConfidence: 0,
  communityId: 'all',
  onlyVerified: false,
  searchQuery: ''
};
