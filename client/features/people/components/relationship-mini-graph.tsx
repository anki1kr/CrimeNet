// @ts-nocheck
"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Network, Sliders, Eye, ArrowRight, RotateCcw, Link2 } from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { RiskChip } from '@/components/sentinel/core/risk-chip';
import { EmptyState } from '@/components/sentinel/core/empty-state';

export interface GraphNode {
  id: string;
  name: string;
  type: 'SUBJECT' | 'FAMILY' | 'ASSOCIATE' | 'KNOWN_CRIMINAL_LINK' | 'CO_OCCURRENCE';
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  reliability: 'CORROBORATED' | 'HIGH' | 'MEDIUM' | 'LOW' | 'UNVERIFIED';
  details: string;
  x?: number;
  y?: number;
}

export interface GraphLink {
  sourceId: string;
  targetId: string;
  relation: string;
  confidence: number;
}

const SAMPLE_NODES: GraphNode[] = [
  { id: 'center', name: 'Rajesh Kumar Sharma', type: 'SUBJECT', riskLevel: 'critical', confidence: 1.0, reliability: 'CORROBORATED', details: 'Primary Subject (Target)' },
  { id: 'node_1', name: 'Vikram Sharma', type: 'FAMILY', riskLevel: 'low', confidence: 0.96, reliability: 'CORROBORATED', details: 'Real Brother (Joint Property Nominee)' },
  { id: 'node_2', name: 'Sunil Tyagi @ Pehalwan', type: 'KNOWN_CRIMINAL_LINK', riskLevel: 'critical', confidence: 0.91, reliability: 'HIGH', details: 'Co-accused in FIR 104/2026' },
  { id: 'node_3', name: 'Deepak Vohra', type: 'ASSOCIATE', riskLevel: 'medium', confidence: 0.84, reliability: 'HIGH', details: 'Hawala & Account Handler' },
  { id: 'node_4', name: 'Amit "Kallu" Gurjar', type: 'KNOWN_CRIMINAL_LINK', riskLevel: 'high', confidence: 0.88, reliability: 'MEDIUM', details: 'Logistics and Safehouse Provider' },
  { id: 'node_5', name: 'Rohini Sighting #12', type: 'CO_OCCURRENCE', riskLevel: 'medium', confidence: 0.76, reliability: 'MEDIUM', details: 'Physical Proximity CCTV match 2026-09-18' }
];

export interface RelationshipMiniGraphProps {
  personId?: string;
  personName?: string;
  className?: string;
}

export function RelationshipMiniGraph({
  personId = 'per_01h8x9k4',
  personName = 'Rajesh Kumar Sharma',
  className = ''
}: RelationshipMiniGraphProps) {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(SAMPLE_NODES[1]);
  const [minConfidence, setMinConfidence] = useState<number>(0.5);

  const filteredNodes = useMemo(() => {
    return SAMPLE_NODES.filter((n) => {
      if (n.type === 'SUBJECT') return true;
      if (n.confidence < minConfidence) return false;
      if (filterType === 'ALL') return true;
      return n.type === filterType;
    });
  }, [filterType, minConfidence]);

  const { nodesWithCoords, links } = useMemo(() => {
    const width = 600, height = 400, centerX = 300, centerY = 200, radius = 140;
    const others = filteredNodes.filter((n) => n.type !== 'SUBJECT');
    const totalOthers = others.length;

    const coords: (GraphNode & { x: number; y: number })[] = [
      { ...SAMPLE_NODES[0], name: personName, x: centerX, y: centerY }
    ];

    others.forEach((node, idx) => {
      const angle = (idx / (totalOthers || 1)) * 2 * Math.PI - Math.PI / 2;
      coords.push({ ...node, x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) });
    });

    const calculatedLinks: GraphLink[] = others.map((node) => ({
      sourceId: 'center', targetId: node.id, relation: node.type.replace('_', ' '), confidence: node.confidence
    }));

    return { nodesWithCoords: coords, links: calculatedLinks };
  }, [filteredNodes, personName]);

  const getNodeColor = (type: GraphNode['type']) => {
    switch (type) {
      case 'SUBJECT': return '#3b82f6';
      case 'KNOWN_CRIMINAL_LINK': return '#ef4444';
      case 'FAMILY': return '#10b981';
      case 'ASSOCIATE': return '#f59e0b';
      case 'CO_OCCURRENCE': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="bg-background border border-foreground/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Network className="w-5 h-5 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-foreground">Entity Relationship Graph</h3>
            <p className="text-xs text-foreground/60">Corroborated 1st-degree associates &amp; co-occurrences</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-foreground/50" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground"
            >
              <option value="ALL">All Links ({SAMPLE_NODES.length - 1})</option>
              <option value="FAMILY">Family Only</option>
              <option value="KNOWN_CRIMINAL_LINK">Criminal Links</option>
              <option value="ASSOCIATE">Direct Associates</option>
              <option value="CO_OCCURRENCE">Co-Occurrences</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 pl-2 border-l border-foreground/15">
            <span className="text-foreground/70">Min Conf:</span>
            <input
              type="range" min="0.5" max="0.95" step="0.05"
              value={minConfidence} onChange={(e) => setMinConfidence(parseFloat(e.target.value))}
              className="w-20 accent-primary cursor-pointer"
            />
            <span className="font-mono text-xs">{Math.round(minConfidence * 100)}%</span>
          </div>

          <button
            onClick={() => { setFilterType('ALL'); setMinConfidence(0.5); setSelectedNode(SAMPLE_NODES[1]); }}
            className="p-1.5 rounded hover:bg-foreground/5 text-foreground/60 hover:text-foreground"
            title="Reset Filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-background border border-foreground/15 rounded-xl p-4 flex flex-col items-center justify-center relative overflow-hidden min-h-[400px]">
          <svg viewBox="0 0 600 400" className="w-full h-full max-h-[400px] select-none">
            {links.map((link, idx) => {
              const source = nodesWithCoords.find((n) => n.id === link.sourceId);
              const target = nodesWithCoords.find((n) => n.id === link.targetId);
              if (!source || !target) return null;
              const isSelected = selectedNode?.id === target.id;
              return (
                <g key={idx}>
                  <line
                    x1={source.x} y1={source.y} x2={target.x} y2={target.y}
                    stroke={isSelected ? '#3b82f6' : 'currentColor'}
                    strokeOpacity={isSelected ? 0.9 : 0.25}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    strokeDasharray={target.type === 'CO_OCCURRENCE' ? '4 4' : undefined}
                  />
                  <text
                    x={(source.x + target.x) / 2} y={(source.y + target.y) / 2 - 6}
                    fill="currentColor" fillOpacity={0.6} fontSize="9" textAnchor="middle" className="font-mono uppercase"
                  >
                    {link.relation} ({Math.round(link.confidence * 100)}%)
                  </text>
                </g>
              );
            })}

            {nodesWithCoords.map((node) => {
              const isCenter = node.type === 'SUBJECT';
              const isSelected = selectedNode?.id === node.id;
              const nodeColor = getNodeColor(node.type);
              return (
                <g key={node.id} onClick={() => setSelectedNode(node)} className="cursor-pointer transition-transform hover:scale-105">
                  {(isCenter || isSelected) && (
                    <circle cx={node.x} cy={node.y} r={isCenter ? 32 : 24} fill="none" stroke={nodeColor} strokeWidth={isSelected ? 3 : 1.5} strokeOpacity={0.4} />
                  )}
                  <circle cx={node.x} cy={node.y} r={isCenter ? 24 : 18} fill={nodeColor} fillOpacity={0.2} stroke={nodeColor} strokeWidth={2} />
                  <text x={node.x} y={node.y + 4} fill="currentColor" fontSize={isCenter ? '11' : '10'} fontWeight="bold" textAnchor="middle">
                    {isCenter ? 'POI' : node.name.slice(0, 2).toUpperCase()}
                  </text>
                  <text x={node.x} y={node.y + (isCenter ? 38 : 28)} fill="currentColor" fontSize="10" fontWeight={isSelected ? 'bold' : 'normal'} textAnchor="middle" className="fill-foreground">
                    {node.name.length > 15 ? node.name.slice(0, 13) + '…' : node.name}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="absolute bottom-3 left-3 bg-background/90 backdrop-blur border border-foreground/15 rounded-lg px-2.5 py-1.5 flex items-center gap-3 text-[10px] text-foreground/70">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Subject</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Criminal</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Family</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Associate</span>
          </div>
        </div>

        <div className="lg:col-span-4 bg-background border border-foreground/15 rounded-xl p-5 flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-foreground/10 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                    {selectedNode.type.replace('_', ' ')}
                  </span>
                  <h4 className="font-bold text-base text-foreground mt-0.5">{selectedNode.name}</h4>
                  <p className="text-xs text-foreground/60">{selectedNode.details}</p>
                </div>
                <RiskChip level={selectedNode.riskLevel} />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-foreground/5">
                  <span className="text-foreground/50">Confidence Score:</span>
                  <span className="font-mono font-bold text-foreground">{Math.round(selectedNode.confidence * 100)}%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-foreground/5">
                  <span className="text-foreground/50">Source Reliability:</span>
                  <StatusPill status="success" label={selectedNode.reliability} />
                </div>
                <div className="flex justify-between py-1 border-b border-foreground/5">
                  <span className="text-foreground/50">Edge Evidence:</span>
                  <span className="text-foreground/80">Call Records &amp; FIR Affidavits</span>
                </div>
              </div>

              <div className="bg-foreground/[0.02] border border-foreground/10 rounded-lg p-3 text-xs text-foreground/70">
                <div className="flex items-center gap-1.5 font-medium text-foreground mb-1">
                  <Link2 className="w-3.5 h-3.5 text-primary" /> Corroboration Path
                </div>
                <p className="text-[11px] leading-relaxed">
                  Linked via direct intercepted communication and mutual presence at identified crime scene location.
                </p>
              </div>

              {selectedNode.type !== 'SUBJECT' && (
                <Link
                  href={`/people/${selectedNode.id}`}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" /> Navigate to Subject 360° Profile
                </Link>
              )}
            </div>
          ) : (
            <EmptyState
              title="No Node Selected"
              description="Click on any node in the relationship graph to inspect link details and confidence scores."
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default RelationshipMiniGraph;
