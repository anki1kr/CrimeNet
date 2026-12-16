/** Turns the API datasets into chart nodes and links. It adds nothing the server did not send. */
import type { CaseGraph } from './api/use-case-graph';
import type { CrimeGraphEdge, CrimeGraphNode, EntityType, GraphEdgeType } from './types';
import type { GraphFiltersInternalState } from './components/filters/filter-constants';

export interface LinkData {
  kind: GraphEdgeType;
  reliability?: string;
}

export interface BuiltGraph {
  nodes: CrimeGraphNode[];
  edges: (CrimeGraphEdge & { link: LinkData })[];
  /** Records that cannot be drawn because one end was never identified. */
  undrawable: number;
}

const short = (id: string) => id.slice(-6);

export function buildGraph({ edges, centrality, communities, predictions, anomalies }: CaseGraph): BuiltGraph {
  const nodes = new Map<string, CrimeGraphNode>();
  const links = new Map<string, BuiltGraph['edges'][number]>();
  let undrawable = 0;

  const node = (id: string, type: EntityType, name: string | null): CrimeGraphNode => {
    let found = nodes.get(id);
    if (!found) {
      // The links carry ids only, so say what the thing is and show the end of its id.
      const kind = type === 'BankAccount' ? 'Account' : type;
      const label = name ?? `${kind} …${short(id)}`;
      found = { id, label, data: { type, title: label } };
      nodes.set(id, found);
    }
    return found;
  };

  if (centrality.status === 'ready') {
    for (const { data } of centrality.data) {
      const item = node(data.personId, 'Person', data.fullName);
      item.size = 10 + data.score * 10;
      item.data!.centrality = data.score;
    }
  }

  if (communities.status === 'ready') {
    for (const { data } of communities.data) {
      const item = node(data.personId, 'Person', data.fullName);
      item.fill = `hsl(${(data.communityId * 137.508) % 360}, 70%, 50%)`;
      item.data!.clusterId = String(data.communityId);
    }
  }

  if (predictions.status === 'ready') {
    for (const { data } of predictions.data) {
      node(data.node1Id, 'Person', data.node1Name);
      node(data.node2Id, 'Person', data.node2Name);
      const id = `predicted-${data.node1Id}-${data.node2Id}`;
      links.set(id, {
        id,
        source: data.node1Id,
        target: data.node2Id,
        label: 'Possible link (not recorded)',
        data: { relationship: 'PREDICTED_LINK' },
        link: { kind: 'PREDICTED_LINK' },
      });
    }
  }

  if (edges.status === 'ready') {
    for (const edge of edges.data.edges) {
      if (!edge.source || !edge.target) {
        undrawable += 1;
        continue;
      }
      const call = edge.type === 'CALL';
      node(edge.source, call ? 'Phone' : 'BankAccount', null);
      node(edge.target, call ? 'Phone' : 'BankAccount', null);
      links.set(edge.id, {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: call ? 'Call' : 'Transaction',
        size: edge.score < 0.6 ? 1 : 2,
        data: { relationship: edge.type, confidence: edge.score },
        link: { kind: call ? 'CALL_RECORD' : 'TRANSACTION', reliability: edge.reliability },
      });
    }
  }

  if (anomalies.status === 'ready') {
    for (const { data } of anomalies.data.transactionAnomalies) {
      const existing = links.get(data.transactionId);
      if (existing) existing.label = 'Unusual transaction';
    }
  }

  return { nodes: [...nodes.values()], edges: [...links.values()], undrawable };
}

export function filterGraph(graph: BuiltGraph, filters: GraphFiltersInternalState): BuiltGraph {
  const query = filters.searchQuery.trim().toLowerCase();
  const nodes = graph.nodes.filter(
    (n) =>
      (filters.communityId === 'all' || n.data?.clusterId === filters.communityId) &&
      (!query || (n.label ?? '').toLowerCase().includes(query)),
  );
  const ids = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => {
    if (!ids.has(e.source) || !ids.has(e.target)) return false;
    if (!filters.edgeTypes.includes(e.link.kind)) return false;
    if (filters.onlyVerified && (e.link.kind === 'PREDICTED_LINK' || e.link.reliability === 'UNVERIFIED')) return false;
    const confidence = e.data?.confidence;
    return confidence === undefined || confidence * 100 >= filters.minConfidence;
  });
  return { nodes, edges, undrawable: graph.undrawable };
}
