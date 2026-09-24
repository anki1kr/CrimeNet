'use client';

import { useQuery } from '@tanstack/react-query';
import { GraphCanvas, useSelection, GraphNode, GraphEdge } from 'reagraph';
import { useState, useMemo, useRef } from 'react';
import { ExplainabilityPanel } from './explainability-panel';
import { GraphSrTableAlternative } from '@/features/core/components/sr-table-alternative';

export function NetworkView({ caseId }: { caseId: string }) {
  const [activeNode, setActiveNode] = useState<string | null>(null);

  const { data: centralityData } = useQuery({
    queryKey: ['graph', caseId, 'centrality'],
    queryFn: async () => {
      const res = await fetch(`/api/graph/${caseId}/centrality`);
      return res.json();
    },
  });

  const { data: communityData } = useQuery({
    queryKey: ['graph', caseId, 'communities'],
    queryFn: async () => {
      const res = await fetch(`/api/graph/${caseId}/communities`);
      return res.json();
    },
  });

  const { data: predictionsData } = useQuery({
    queryKey: ['graph', caseId, 'link-predictions'],
    queryFn: async () => {
      const res = await fetch(`/api/graph/${caseId}/link-predictions`);
      return res.json();
    },
  });

  const { data: anomaliesData } = useQuery({
    queryKey: ['graph', caseId, 'anomalies'],
    queryFn: async () => {
      const res = await fetch(`/api/graph/${caseId}/anomalies`);
      return res.json();
    },
  });

  const { data: edgesData } = useQuery({
    queryKey: ['graph', caseId, 'edges'],
    queryFn: async () => {
      const res = await fetch(`/api/graph/${caseId}/edges`);
      return res.json();
    },
  });

  const { nodes, edges, insightsMap } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeList: GraphEdge[] = [];
    const insights = new Map<string, any>(); // Maps nodeId/edgeId to its explainability payload

    // 1. Centrality -> Nodes
    if (centralityData?.data) {
      centralityData.data.forEach((item: any) => {
        const pId = item.data.personId;
        if (!nodeMap.has(pId)) {
          nodeMap.set(pId, {
            id: pId,
            label: item.data.fullName || `Person ${pId.slice(0, 5)}`,
            // size based on centrality
            size: 10 + (item.data.score * 50),
            // render face-crop thumbnail if available (assume an endpoint serves it)
            icon: item.photoR2Key ? `/api/evidence/download?key=${item.photoR2Key}` : undefined,
          });
          insights.set(pId, { type: 'centrality', data: item.data, explanation: item.explanation });
        }
      });
    }

    // 2. Communities -> Colors
    if (communityData?.data) {
      communityData.data.forEach((item: any) => {
        const pId = item.data.personId;
        const node = nodeMap.get(pId);
        if (node) {
          // just pseudo-random color by community ID
          const hue = (item.data.communityId * 137.508) % 360;
          nodeMap.set(pId, {
            ...node,
            fill: `hsl(${hue}, 70%, 50%)`,
          });
          // append community insight
          const existing = insights.get(pId);
          insights.set(pId, { 
            ...existing, 
            communityData: item.data, 
            communityExplanation: item.explanation 
          });
        } else {
          nodeMap.set(pId, {
            id: pId,
            label: item.data.fullName || `Person ${pId.slice(0, 5)}`,
            size: 15,
          });
        }
      });
    }

    // 3. Link Predictions -> Edges
    if (predictionsData?.data) {
      predictionsData.data.forEach((item: any) => {
        const eId = `${item.data.node1Id}-${item.data.node2Id}-pred`;
        edgeList.push({
          id: eId,
          source: item.data.node1Id,
          target: item.data.node2Id,
          label: 'Predicted Link',
        });
        insights.set(eId, { type: 'prediction', data: item.data, explanation: item.explanation });
        
        // Ensure nodes exist
        if (!nodeMap.has(item.data.node1Id)) {
          nodeMap.set(item.data.node1Id, { id: item.data.node1Id, label: item.data.node1Name || item.data.node1Id });
        }
        if (!nodeMap.has(item.data.node2Id)) {
          nodeMap.set(item.data.node2Id, { id: item.data.node2Id, label: item.data.node2Name || item.data.node2Id });
        }
      });
    }

    // 4. Anomalies (Transactions & Calls)
    if (anomaliesData?.data) {
      anomaliesData.data.transactionAnomalies?.forEach((item: any) => {
        const eId = item.data.transactionId;
        edgeList.push({
          id: eId,
          source: item.data.fromAccountId, // Note: The schema links BankAccount, but for the graph we'll render as connected
          target: item.data.toAccountId,
          label: 'Anomalous Txn',
        });
        insights.set(eId, { type: 'anomaly', data: item.data, explanation: item.explanation });
        
        // Stub missing nodes
        if (!nodeMap.has(item.data.fromAccountId)) nodeMap.set(item.data.fromAccountId, { id: item.data.fromAccountId, label: 'Account' });
        if (!nodeMap.has(item.data.toAccountId)) nodeMap.set(item.data.toAccountId, { id: item.data.toAccountId, label: 'Account' });
      });

      anomaliesData.data.callBursts?.forEach((item: any) => {
        // Call bursts are assigned to a phone/person
        // Stub missing nodes
        if (!nodeMap.has(item.data.callerPhoneId)) nodeMap.set(item.data.callerPhoneId, { id: item.data.callerPhoneId, label: 'Phone' });
        if (!nodeMap.has(item.data.calleePhoneId)) nodeMap.set(item.data.calleePhoneId, { id: item.data.calleePhoneId, label: 'Phone' });
      });
    }

    // 5. Known Edges (e.g. CallRecords)
    if (edgesData?.data) {
      edgesData.data.forEach((edge: any) => {
        edgeList.push({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.type,
          // Highlight visually if score is low
          size: edge.score < 0.6 ? 1 : 2,
        });
        insights.set(edge.id, { type: 'reliability', data: edge, explanation: edge.explanation });
        
        // Ensure nodes exist for these edges
        if (!nodeMap.has(edge.source)) nodeMap.set(edge.source, { id: edge.source, label: 'Entity' });
        if (!nodeMap.has(edge.target)) nodeMap.set(edge.target, { id: edge.target, label: 'Entity' });
      });
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: edgeList,
      insightsMap: insights,
    };
  }, [centralityData, communityData, predictionsData, anomaliesData, edgesData]);

  const canvasRef = useRef<any>(null);
  const { selections, onNodeClick, onCanvasClick } = useSelection({
    ref: canvasRef,
    nodes,
    edges,
    onSelection: (s) => {
      if (s.length > 0) setActiveNode(s[0]);
    }
  });

  return (
    <div className="flex w-full h-[600px] border rounded-lg overflow-hidden bg-muted/10 relative">
      <GraphSrTableAlternative
        caseId={caseId}
        nodes={nodes.map((n) => ({
          id: n.id,
          label: n.label || n.id,
          type: (n as any).type || 'Entity',
          centrality: (n as any).centrality,
        }))}
        edges={edges.map((e) => ({
          source: e.source,
          target: e.target,
          relationship: (e as any).label || (e as any).relationship || 'CONNECTED_TO',
        }))}
      />

      <div className="flex-1 relative">
        {nodes.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            Loading graph data or no nodes found...
          </div>
        ) : (
          <GraphCanvas
            ref={canvasRef}
            nodes={nodes}
            edges={edges}
            selections={selections}
            onNodeClick={onNodeClick}
            onCanvasClick={(e) => {
              if (onCanvasClick) onCanvasClick(e);
              setActiveNode(null);
            }}
            layoutType="forceDirected2d"
          />
        )}
      </div>

      {activeNode && insightsMap.has(activeNode) && (
        <div className="w-80 border-l bg-background shadow-lg overflow-y-auto">
          <ExplainabilityPanel insight={insightsMap.get(activeNode)} />
        </div>
      )}
    </div>
  );
}
