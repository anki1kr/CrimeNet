'use client';

import React, { useState } from 'react';
import {
  User,
  Phone,
  CreditCard,
  Car,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  GitBranch,
  Route,
  BookmarkPlus,
  GitMerge,
  Eye,
  EyeOff,
  X,
  Layers
} from 'lucide-react';
import type {
  GraphInspectorEntity,
  GraphInspectorEdge,
  GraphEntityType
} from '../../types';
import {
  MOCK_ENTITY_PERSON,
  MOCK_ENTITY_PHONE,
  MOCK_ENTITY_BANK
} from '../../inspector-mock-data';
import { EdgeInspector } from './edge-inspector';
import { InspectorTimeline } from './inspector-timeline';
import { InspectorProvenance } from './inspector-provenance';

export interface GraphInspectorProps {
  entity?: GraphInspectorEntity | null;
  edge?: GraphInspectorEdge | null;
  onAction?: (action: string, payload: any) => void;
  onClose?: () => void;
  className?: string;
}

type TabType = 'overview' | 'timeline' | 'provenance';

const ENTITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  PERSON: User,
  PHONE: Phone,
  BANK_ACCOUNT: CreditCard,
  VEHICLE: Car,
  LOCATION: MapPin
};

export function GraphInspector({
  entity: customEntity,
  edge,
  onAction,
  onClose,
  className = ''
}: GraphInspectorProps) {
  // If no entity or edge is passed, default to mock person so user can explore immediately
  const [internalEntity, setInternalEntity] = useState<GraphInspectorEntity | null>(
    MOCK_ENTITY_PERSON
  );

  const activeEntity = customEntity !== undefined ? customEntity : internalEntity;

  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [unmaskedKeys, setUnmaskedKeys] = useState<Record<string, boolean>>({});

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const toggleMask = (key: string) => {
    setUnmaskedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const triggerAction = (actionName: string, payload?: any) => {
    if (onAction) {
      onAction(actionName, payload || activeEntity || edge);
    }
  };

  // Inspecting an Edge instead of a Node
  if (edge && !activeEntity) {
    return <EdgeInspector edge={edge} onClose={onClose} className={className} />;
  }

  // Empty State if neither entity nor edge is available
  if (!activeEntity) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center p-6 rounded-xl border bg-card text-card-foreground ${className}`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-3">
          <Layers className="h-6 w-6" />
        </div>
        <h4 className="font-semibold text-sm">No Graph Entity Selected</h4>
        <p className="text-xs text-muted-foreground max-w-xs mt-1 mb-4">
          Click any node or edge in the graph canvas to inspect attributes, timeline, and provenance.
        </p>
        <div className="flex flex-col gap-1.5 w-full max-w-xs text-xs">
          <span className="text-[10px] uppercase font-semibold text-muted-foreground text-left">
            Or Preview Sample Entity:
          </span>
          <button
            type="button"
            onClick={() => setInternalEntity(MOCK_ENTITY_PERSON)}
            className="flex items-center justify-between p-2 rounded border bg-background hover:bg-muted text-left transition"
          >
            <span>Rajesh Kumar @ Goldy</span>
            <span className="text-[10px] text-primary font-medium">Person</span>
          </button>
          <button
            type="button"
            onClick={() => setInternalEntity(MOCK_ENTITY_PHONE)}
            className="flex items-center justify-between p-2 rounded border bg-background hover:bg-muted text-left transition"
          >
            <span>+91 98101 23456</span>
            <span className="text-[10px] text-sky-600 font-medium">Phone</span>
          </button>
          <button
            type="button"
            onClick={() => setInternalEntity(MOCK_ENTITY_BANK)}
            className="flex items-center justify-between p-2 rounded border bg-background hover:bg-muted text-left transition"
          >
            <span>HDFC A/C ••••8819</span>
            <span className="text-[10px] text-emerald-600 font-medium">Bank</span>
          </button>
        </div>
      </div>
    );
  }

  const iconKey = (activeEntity.type || '').toUpperCase() as GraphEntityType;
  const IconComponent = ENTITY_ICONS[iconKey] || User;

  return (
    <div
      className={`flex flex-col h-full rounded-xl border bg-card shadow-sm text-card-foreground overflow-hidden ${className}`}
      data-testid="graph-inspector-panel"
    >
      {/* 1. Entity Card Header */}
      <div className="p-4 border-b bg-muted/20">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              <IconComponent className="h-6 w-6" />
              {activeEntity.status === 'IDENTIFIED' && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-background"
                  title="Identified Entity"
                />
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted uppercase tracking-wider">
                  {activeEntity.type}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                    activeEntity.status === 'IDENTIFIED'
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  }`}
                >
                  {activeEntity.status}
                </span>
                {activeEntity.identitySource && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    {activeEntity.identitySource}
                  </span>
                )}
              </div>

              <h3 className="font-semibold text-base mt-1 text-foreground leading-tight">
                {activeEntity.label}
              </h3>

              <div className="flex items-center gap-2 mt-1 font-mono text-[11px] text-muted-foreground">
                <span>ID: {activeEntity.id}</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(activeEntity.id, 'entity_id')}
                  className="hover:text-foreground transition"
                  title="Copy Entity ID"
                >
                  {copiedKey === 'entity_id' ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 hover:bg-muted text-muted-foreground"
              title="Close Inspector"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* JJ Act Minor Redaction Warning */}
        {activeEntity.isMinor && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-rose-500/10 border border-rose-500/30 p-2 text-rose-700 dark:text-rose-300 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="font-medium text-[11px]">
              JJ Act s.74 Protected: Individual is a minor. Identity and photographs must remain redacted.
            </span>
          </div>
        )}

        {/* Centrality & Risk Score */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg border bg-background/80 p-1.5">
            <span className="text-[10px] text-muted-foreground block">Centrality</span>
            <span className="font-mono font-semibold text-primary">
              {activeEntity.centralityScore !== undefined
                ? (activeEntity.centralityScore * 100).toFixed(0) + '%'
                : '—'}
            </span>
          </div>
          <div className="rounded-lg border bg-background/80 p-1.5">
            <span className="text-[10px] text-muted-foreground block">Risk Rating</span>
            <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
              {activeEntity.riskScore !== undefined
                ? (activeEntity.riskScore * 10).toFixed(1) + '/10'
                : '—'}
            </span>
          </div>
          <div className="rounded-lg border bg-background/80 p-1.5">
            <span className="text-[10px] text-muted-foreground block">Cluster</span>
            <span className="font-semibold text-foreground">
              #{activeEntity.communityId ?? '1'}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b text-xs font-medium bg-muted/40">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 text-center border-b-2 transition ${
            activeTab === 'overview'
              ? 'border-primary text-primary bg-background font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Identifiers
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('timeline')}
          className={`flex-1 py-2 text-center border-b-2 transition ${
            activeTab === 'timeline'
              ? 'border-primary text-primary bg-background font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Timeline ({activeEntity.timeline?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('provenance')}
          className={`flex-1 py-2 text-center border-b-2 transition ${
            activeTab === 'provenance'
              ? 'border-primary text-primary bg-background font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Provenance ({activeEntity.provenance?.length ?? 0})
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 text-xs">
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              {activeEntity.identifiers.map((ident) => {
                const isMasked = ident.isSensitive && !unmaskedKeys[ident.key];
                const displayVal = isMasked ? '••••••••••••' : ident.value;

                return (
                  <div
                    key={ident.key}
                    className="flex items-center justify-between rounded-lg border bg-background/60 p-2 hover:bg-muted/30 transition"
                  >
                    <div className="flex flex-col pr-2 truncate">
                      <span className="text-[10px] text-muted-foreground uppercase font-medium">
                        {ident.label}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
                        <span className="truncate">{displayVal}</span>
                        {ident.verified && (
                          <span title="Verified">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ident.isSensitive && (
                        <button
                          type="button"
                          onClick={() => toggleMask(ident.key)}
                          className="rounded p-1 hover:bg-muted text-muted-foreground"
                          title={isMasked ? 'Reveal field' : 'Mask field'}
                        >
                          {isMasked ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyToClipboard(ident.value, ident.key)}
                        className="rounded p-1 hover:bg-muted text-muted-foreground"
                        title="Copy to clipboard"
                      >
                        {copiedKey === ident.key ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeEntity.notes && activeEntity.notes.length > 0 && (
              <div className="rounded-lg border bg-muted/20 p-2.5">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">
                  Investigative Findings
                </span>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-muted-foreground">
                  {activeEntity.notes.map((note, idx) => (
                    <li key={idx} className="leading-snug">{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <InspectorTimeline timeline={activeEntity.timeline || activeEntity.timelineEvents || []} />
        )}

        {activeTab === 'provenance' && (
          <InspectorProvenance provenance={activeEntity.provenance} />
        )}
      </div>

      {/* 4. Actions Footer */}
      <div className="border-t bg-muted/30 p-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => triggerAction('expand_neighbors')}
            className="flex items-center justify-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition"
            title="Expand 1-hop connected neighbors in graph"
          >
            <GitBranch className="h-3.5 w-3.5 text-primary" />
            Expand Neighbors
          </button>
          <button
            type="button"
            onClick={() => triggerAction('find_shortest_path')}
            className="flex items-center justify-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition"
            title="Calculate shortest path to another entity"
          >
            <Route className="h-3.5 w-3.5 text-indigo-500" />
            Shortest Path
          </button>
          <button
            type="button"
            onClick={() => triggerAction('add_to_dossier')}
            className="flex items-center justify-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition"
            title="Add entity to case investigation dossier"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-emerald-500" />
            Add to Dossier
          </button>
          <button
            type="button"
            onClick={() => triggerAction('entity_merge')}
            className="flex items-center justify-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition"
            title="Flag as entity resolution candidate"
          >
            <GitMerge className="h-3.5 w-3.5 text-amber-500" />
            Merge Entity
          </button>
        </div>
      </div>
    </div>
  );
}
