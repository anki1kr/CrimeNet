'use client';

import React, { use, useMemo, useState } from 'react';
import { GraphEngine } from '@/features/graph/components/engine/graph-engine';
import { GraphFilters } from '@/features/graph/components/filters/graph-filters';
import { DEFAULT_FILTER_STATE } from '@/features/graph/components/filters/filter-constants';
import { GraphInspector } from '@/features/graph/components/inspector/graph-inspector';
import { GraphAnalytics } from '@/features/graph/components/analytics/graph-analytics';
import { GraphStatus } from '@/features/graph/components/status/graph-status';
import { useCaseGraph } from '@/features/graph/api/use-case-graph';
import { buildGraph, filterGraph } from '@/features/graph/build-graph';
import type { GraphCommunity, GraphEdgeType, GraphInspectorEntity } from '@/features/graph/types';

export default function KnowledgeGraphStudio({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [filters, setFilters] = useState(DEFAULT_FILTER_STATE);
  const data = useCaseGraph(caseId);

  const graph = buildGraph(data);
  const shown = filterGraph(graph, filters);

  const communities = useMemo<GraphCommunity[]>(() => {
    if (data.communities.status !== 'ready' || data.communities.data.length === 0) return [];
    const sizes = new Map<string, number>();
    for (const { data: member } of data.communities.data) {
      const id = String(member.communityId);
      sizes.set(id, (sizes.get(id) ?? 0) + 1);
    }
    return [
      { id: 'all', name: 'All communities', color: '#6366f1', nodeCount: data.communities.data.length },
      ...[...sizes].map(([id, size]) => ({
        id,
        name: `Community #${id}`,
        color: `hsl(${(Number(id) * 137.508) % 360}, 70%, 50%)`,
        nodeCount: size,
      })),
    ];
  }, [data.communities]);

  // A count is shown only for a dataset that actually loaded.
  const edgeCounts: Partial<Record<GraphEdgeType, number>> = {};
  const count = (kind: GraphEdgeType) => graph.edges.filter((e) => e.link.kind === kind).length;
  if (data.edges.status === 'ready') {
    edgeCounts.CALL_RECORD = count('CALL_RECORD');
    edgeCounts.TRANSACTION = count('TRANSACTION');
  }
  if (data.predictions.status === 'ready') edgeCounts.PREDICTED_LINK = count('PREDICTED_LINK');

  const selected = graph.nodes.find((n) => n.id === selectedNodeId);
  const entity: GraphInspectorEntity | null = selected
    ? {
        id: selected.id,
        label: selected.label ?? selected.id,
        type: selected.data?.type ?? 'Person',
        identifiers: [{ key: 'id', label: 'Record ID', value: selected.id }],
        timelineEvents: [],
        provenance: [],
        centralityScore: selected.data?.centrality,
        communityId: selected.data?.clusterId,
      }
    : null;

  return (
    <div className="flex h-[calc(100vh-64px)] w-full overflow-hidden bg-background">
      <div className="w-80 shrink-0 space-y-3 overflow-y-auto border-r bg-card p-3">
        <GraphAnalytics graph={data} />
        <GraphFilters value={filters} onChange={setFilters} availableCommunities={communities} edgeCounts={edgeCounts} />
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto bg-muted/50 p-3">
        <GraphStatus data={data} nodeCount={graph.nodes.length} undrawable={graph.undrawable} />
        {graph.nodes.length > 0 && (
          <GraphEngine
            nodes={shown.nodes}
            edges={shown.edges}
            showInspector={false}
            onNodeSelect={(n) => setSelectedNodeId(n?.id ?? null)}
          />
        )}
        <p className="text-xs text-muted-foreground">
          A timeline is not available yet: the link records are returned without timestamps.
        </p>
      </div>

      <div className="w-[360px] shrink-0 overflow-y-auto border-l bg-card">
        <GraphInspector entity={entity} />
      </div>
    </div>
  );
}
