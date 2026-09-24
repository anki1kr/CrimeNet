'use client';

import React, { useState } from 'react';
import {
  Filter,
  RotateCcw,
  ShieldCheck,
  Calendar,
  Share2,
  Percent,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  PhoneCall,
  CreditCard,
  Video,
  Database,
  Camera,
  Users,
  Layers
} from 'lucide-react';
import type {
  GraphFilterState,
  GraphEdgeType,
  EvidenceSourceType,
  GraphCommunity
} from '../../types';
import { EDGE_TYPE_CONFIG } from '../../utils';
import { MOCK_COMMUNITIES } from '../../inspector-mock-data';

import {
  ALL_EDGE_TYPES,
  ALL_EVIDENCE_TYPES,
  DEFAULT_FILTER_STATE,
  type GraphFiltersInternalState
} from './filter-constants';

export interface GraphFiltersProps {
  value?: Partial<GraphFiltersInternalState>;
  onChange?: (filters: GraphFiltersInternalState) => void;
  availableCommunities?: GraphCommunity[];
  edgeCounts?: Partial<Record<GraphEdgeType, number>>;
  className?: string;
  onReset?: () => void;
}

export function GraphFilters({
  value,
  onChange,
  availableCommunities = MOCK_COMMUNITIES,
  edgeCounts = {
    CALL_RECORD: 42,
    TRANSACTION: 28,
    CO_OCCURRENCE: 14,
    FAMILY_OR_ASSOCIATE: 8,
    OWNERSHIP: 19,
    PHYSICAL_PROXIMITY: 11,
    PREDICTED_LINK: 6
  },
  className = '',
  onReset
}: GraphFiltersProps) {
  const [internalState, setInternalState] = useState<GraphFiltersInternalState>({
    ...DEFAULT_FILTER_STATE,
    ...value
  });

  const state = { ...internalState, ...value };

  const updateFilters = (patch: Partial<GraphFiltersInternalState>) => {
    const updated = { ...state, ...patch };
    setInternalState(updated);
    if (onChange) onChange(updated);
  };

  // Collapsible accordion sections
  const [openSections, setOpenSections] = useState({
    edgeTypes: true,
    confidence: true,
    evidence: true,
    dateRange: true,
    community: true,
    verification: true
  });

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleReset = () => {
    setInternalState(DEFAULT_FILTER_STATE);
    if (onChange) onChange(DEFAULT_FILTER_STATE);
    if (onReset) onReset();
  };

  // Toggle single edge type
  const toggleEdgeType = (type: GraphEdgeType) => {
    const exists = state.edgeTypes.includes(type);
    const updated = exists
      ? state.edgeTypes.filter((t) => t !== type)
      : [...state.edgeTypes, type];
    updateFilters({ edgeTypes: updated });
  };

  // Toggle single evidence source type
  const toggleEvidenceType = (source: EvidenceSourceType) => {
    const exists = state.sourceEvidenceTypes.includes(source);
    const updated = exists
      ? state.sourceEvidenceTypes.filter((s) => s !== source)
      : [...state.sourceEvidenceTypes, source];
    updateFilters({ sourceEvidenceTypes: updated });
  };

  // Count active non-default filters
  const activeFilterCount =
    (state.edgeTypes.length < ALL_EDGE_TYPES.length ? 1 : 0) +
    (state.minConfidence > 0 ? 1 : 0) +
    (state.sourceEvidenceTypes.length < ALL_EVIDENCE_TYPES.length ? 1 : 0) +
    (state.dateRange.start || state.dateRange.end ? 1 : 0) +
    (state.communityId !== 'all' ? 1 : 0) +
    (state.onlyVerified ? 1 : 0) +
    (state.searchQuery ? 1 : 0);

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm text-card-foreground ${className}`}
      data-testid="graph-filters-panel"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Filter className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-sm leading-none">Graph Filters</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Refine entities, relationships & evidence
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {activeFilterCount > 0 && (
            <span className="flex h-5 items-center rounded-full bg-primary/15 px-2 text-[10px] font-semibold text-primary">
              {activeFilterCount} active
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition"
            title="Reset all filters to defaults"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Global Search Input */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          type="text"
          value={state.searchQuery}
          onChange={(e) => updateFilters({ searchQuery: e.target.value })}
          placeholder="Filter nodes by name, phone, account..."
          className="h-8 w-full rounded-md border bg-background pl-8 pr-3 text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      {/* Section 1: Edge Types */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('edgeTypes')}
            className="flex items-center gap-1.5 font-medium text-xs text-foreground"
          >
            <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
            Edge Types ({state.edgeTypes.length}/{ALL_EDGE_TYPES.length})
            {openSections.edgeTypes ? (
              <ChevronUp className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
          <div className="flex items-center gap-1 text-[10px]">
            <button
              type="button"
              onClick={() => updateFilters({ edgeTypes: [...ALL_EDGE_TYPES] })}
              className="text-primary hover:underline"
            >
              All
            </button>
            <span className="text-muted-foreground">·</span>
            <button
              type="button"
              onClick={() => updateFilters({ edgeTypes: [] })}
              className="text-muted-foreground hover:underline"
            >
              None
            </button>
          </div>
        </div>

        {openSections.edgeTypes && (
          <div className="mt-2.5 grid grid-cols-1 gap-1.5">
            {ALL_EDGE_TYPES.map((type) => {
              const info = EDGE_TYPE_CONFIG[type];
              const isSelected = state.edgeTypes.includes(type);
              const count = edgeCounts[type] ?? 0;

              return (
                <label
                  key={type}
                  className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs cursor-pointer border transition ${
                    isSelected
                      ? 'bg-background border-border shadow-2xs font-medium'
                      : 'border-transparent text-muted-foreground hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleEdgeType(type)}
                      className="sr-only"
                    />
                    <div
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: info.color }}
                    />
                    <span className="truncate">{info.label}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {count}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Min Confidence Score */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('confidence')}
            className="flex items-center gap-1.5 font-medium text-xs text-foreground"
          >
            <Percent className="h-3.5 w-3.5 text-muted-foreground" />
            Min Confidence
            {openSections.confidence ? (
              <ChevronUp className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
          <span
            className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
              state.minConfidence >= 80
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : state.minConfidence >= 50
                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            ≥ {state.minConfidence}%
          </span>
        </div>

        {openSections.confidence && (
          <div className="mt-2.5 flex flex-col gap-2">
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={state.minConfidence}
              onChange={(e) =>
                updateFilters({ minConfidence: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0% (All claims)</span>
              <span>50% (Standard)</span>
              <span>80% (High rigor)</span>
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Source Evidence Type */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('evidence')}
            className="flex items-center gap-1.5 font-medium text-xs text-foreground"
          >
            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            Evidence Sources ({state.sourceEvidenceTypes.length})
            {openSections.evidence ? (
              <ChevronUp className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
        </div>

        {openSections.evidence && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {ALL_EVIDENCE_TYPES.map(({ type, label, icon: Icon }) => {
              const isSelected = state.sourceEvidenceTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleEvidenceType(type)}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] border font-medium transition ${
                    isSelected
                      ? 'bg-primary/10 border-primary/30 text-primary'
                      : 'bg-background border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 4: Date Range */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('dateRange')}
            className="flex items-center gap-1.5 font-medium text-xs text-foreground"
          >
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            Date Range
            {openSections.dateRange ? (
              <ChevronUp className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
          {(state.dateRange.start || state.dateRange.end) && (
            <button
              type="button"
              onClick={() => updateFilters({ dateRange: { start: '', end: '' } })}
              className="text-[10px] text-muted-foreground hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        {openSections.dateRange && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-muted-foreground">From Date</span>
              <input
                type="date"
                value={state.dateRange.start || ''}
                onChange={(e) =>
                  updateFilters({
                    dateRange: { ...state.dateRange, start: e.target.value }
                  })
                }
                className="mt-0.5 h-7 w-full rounded border bg-background px-2 text-[11px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground">To Date</span>
              <input
                type="date"
                value={state.dateRange.end || ''}
                onChange={(e) =>
                  updateFilters({
                    dateRange: { ...state.dateRange, end: e.target.value }
                  })
                }
                className="mt-0.5 h-7 w-full rounded border bg-background px-2 text-[11px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}
      </div>

      {/* Section 5: Community Detection Cluster */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('community')}
            className="flex items-center gap-1.5 font-medium text-xs text-foreground"
          >
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            Community Cluster
            {openSections.community ? (
              <ChevronUp className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
        </div>

        {openSections.community && (
          <div className="mt-2.5 flex flex-col gap-1">
            {availableCommunities.map((c) => {
              const isSelected = state.communityId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateFilters({ communityId: c.id })}
                  className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition border ${
                    isSelected
                      ? 'bg-background border-border shadow-2xs font-medium'
                      : 'border-transparent text-muted-foreground hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="truncate">{c.name}</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {c.nodeCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 6: Only Verified Toggle */}
      <div className="border rounded-lg p-2.5 bg-muted/20">
        <label className="flex items-start justify-between gap-2 cursor-pointer">
          <div className="flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <span className="font-medium text-xs text-foreground block">
                Only Verified Sources
              </span>
              <span className="text-[11px] text-muted-foreground block leading-tight mt-0.5">
                Exclude UNVERIFIED claims; show corroborated records
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            checked={state.onlyVerified}
            onChange={(e) => updateFilters({ onlyVerified: e.target.checked })}
            className="sr-only"
          />
          <div
            className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
              state.onlyVerified ? 'bg-emerald-600' : 'bg-muted'
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-background shadow ring-0 transition duration-200 ease-in-out ${
                state.onlyVerified ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </div>
        </label>
      </div>
    </div>
  );
}
