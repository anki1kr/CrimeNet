'use client';

import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GraphEngine } from '@/features/graph/components/engine/graph-engine';
import { GraphNavigation } from '@/features/graph/components/navigation/graph-navigation';
import { TimeSlider } from '@/features/graph/components/time/time-slider';
import { GraphFilters } from '@/features/graph/components/filters/graph-filters';
import { GraphInspector } from '@/features/graph/components/inspector/graph-inspector';
import { GraphAnalytics } from '@/features/graph/components/analytics/graph-analytics';
import type { CrimeGraphNode, CrimeGraphEdge } from '@/features/graph/types';

export default function KnowledgeGraphStudio({ params }: { params: { caseId: string } }) {
  const { caseId } = params;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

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

  const { nodes, edges, inspectorEntity } = useMemo(() => {
    const nodeMap = new Map<string, CrimeGraphNode>();
    const edgeList: CrimeGraphEdge[] = [];

    // 1. Centrality -> Nodes
    if (centralityData?.data) {
      centralityData.data.forEach((item: any) => {
        const pId = item.data.personId;
        if (!nodeMap.has(pId)) {
          nodeMap.set(pId, {
            id: pId,
            label: item.data.fullName || `Person ${pId.slice(0, 5)}`,
            size: 10 + (item.data.score * 50),
            data: {
              type: 'Person',
              title: item.data.fullName || `Person ${pId.slice(0, 5)}`,
              centrality: item.data.score,
            }
          });
        }
      });
    }

    // 2. Communities -> Colors/Clusters
    if (communityData?.data) {
      communityData.data.forEach((item: any) => {
        const pId = item.data.personId;
        const node = nodeMap.get(pId);
        if (node) {
          const hue = (item.data.communityId * 137.508) % 360;
          node.fill = `hsl(${hue}, 70%, 50%)`;
          if (node.data) node.data.clusterId = String(item.data.communityId);
        } else {
          nodeMap.set(pId, {
            id: pId,
            label: item.data.fullName || `Person ${pId.slice(0, 5)}`,
            size: 15,
            data: {
              type: 'Person',
              title: item.data.fullName || `Person ${pId.slice(0, 5)}`,
              clusterId: String(item.data.communityId),
            }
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
          data: { relationship: 'PREDICTED_LINK', confidence: item.data.score }
        });
        if (!nodeMap.has(item.data.node1Id)) {
          nodeMap.set(item.data.node1Id, { id: item.data.node1Id, label: item.data.node1Name || item.data.node1Id, data: { type: 'Person', title: item.data.node1Name || item.data.node1Id } });
        }
        if (!nodeMap.has(item.data.node2Id)) {
          nodeMap.set(item.data.node2Id, { id: item.data.node2Id, label: item.data.node2Name || item.data.node2Id, data: { type: 'Person', title: item.data.node2Name || item.data.node2Id } });
        }
      });
    }

    // 4. Anomalies
    if (anomaliesData?.data) {
      anomaliesData.data.transactionAnomalies?.forEach((item: any) => {
        const eId = item.data.transactionId;
        edgeList.push({
          id: eId,
          source: item.data.fromAccountId,
          target: item.data.toAccountId,
          label: 'Anomalous Txn',
          data: { relationship: 'TRANSACTION', transactionAmount: item.data.amount }
        });
        if (!nodeMap.has(item.data.fromAccountId)) nodeMap.set(item.data.fromAccountId, { id: item.data.fromAccountId, label: 'Account', data: { type: 'BankAccount', title: 'Account' } });
        if (!nodeMap.has(item.data.toAccountId)) nodeMap.set(item.data.toAccountId, { id: item.data.toAccountId, label: 'Account', data: { type: 'BankAccount', title: 'Account' } });
      });

      anomaliesData.data.callBursts?.forEach((item: any) => {
        if (!nodeMap.has(item.data.callerPhoneId)) nodeMap.set(item.data.callerPhoneId, { id: item.data.callerPhoneId, label: 'Phone', data: { type: 'Phone', title: 'Phone' } });
        if (!nodeMap.has(item.data.calleePhoneId)) nodeMap.set(item.data.calleePhoneId, { id: item.data.calleePhoneId, label: 'Phone', data: { type: 'Phone', title: 'Phone' } });
      });
    }

    // 5. Known Edges
    if (edgesData?.data) {
      edgesData.data.forEach((edge: any) => {
        edgeList.push({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.type,
          size: edge.score < 0.6 ? 1 : 2,
          data: { relationship: edge.type, confidence: edge.score }
        });
        if (!nodeMap.has(edge.source)) nodeMap.set(edge.source, { id: edge.source, label: 'Entity', data: { type: 'Person', title: 'Entity' } });
        if (!nodeMap.has(edge.target)) nodeMap.set(edge.target, { id: edge.target, label: 'Entity', data: { type: 'Person', title: 'Entity' } });
      });
    }

    const builtNodes = Array.from(nodeMap.values());
    
    let activeInspectorEntity = null;
    if (selectedNodeId) {
      const selectedNode = builtNodes.find(n => n.id === selectedNodeId);
      if (selectedNode) {
        activeInspectorEntity = {
          id: selectedNode.id,
          label: selectedNode.label || selectedNode.id,
          type: selectedNode.data?.type || 'PERSON',
          identifiers: [{ key: 'id', label: 'ID', value: selectedNode.id }],
          timelineEvents: [],
          provenance: [],
          data: selectedNode.data
        };
      }
    }

    return {
      nodes: builtNodes,
      edges: edgeList,
      inspectorEntity: activeInspectorEntity
    };
  }, [centralityData, communityData, predictionsData, anomaliesData, edgesData, selectedNodeId]);

  return (
    <div className="flex h-[calc(100vh-64px)] w-full overflow-hidden bg-background">
      {/* Left Sidebar: Navigation & Filters */}
      <div className="w-80 flex flex-col border-r bg-card z-10 shadow-sm relative">
        <GraphNavigation nodes={nodes} edges={edges} />
        <div className="flex-1 overflow-y-auto">
          <GraphFilters />
        </div>
      </div>

      {/* Main Canvas Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden bg-muted/50">
        <div className="absolute top-4 left-4 z-10">
          <GraphAnalytics />
        </div>
        
        <div className="flex-1 relative">
          <GraphEngine 
            nodes={nodes} 
            edges={edges} 
            onNodeSelect={(n) => setSelectedNodeId(n?.id || null)}
          />
        </div>

        {/* Time Slider overlay at bottom */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 w-full max-w-3xl px-4">
          <TimeSlider />
        </div>
      </div>

      {/* Right Sidebar: Inspector */}
      <div className="w-[400px] border-l bg-card z-10 shadow-sm overflow-y-auto">
        <GraphInspector entity={inspectorEntity} />
      </div>
    </div>
  );
}
