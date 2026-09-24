'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import type { LayoutTypes } from 'reagraph';
import {
  Search,
  X,
  LassoSelect,
  Focus,
  Network,
  Orbit,
  GitFork,
  Layers,
  CircleDot,
  Spline,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Check,
  ChevronDown,
  User,
  Phone,
  Landmark,
  Car,
  MapPin,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CrimeGraphEdge,
  CrimeGraphNode,
  EntityType,
  ENTITY_BADGES,
  ENTITY_COLORS,
  GRAPH_LAYOUT_OPTIONS,
} from '../../types';
import { MOCK_GRAPH_EDGES, MOCK_GRAPH_NODES } from '../../mock-data';

export interface GraphNavigationProps {
  nodes?: CrimeGraphNode[];
  edges?: CrimeGraphEdge[];
  selectedNodeIds?: string[];
  onSelectNode?: (nodeId: string) => void;
  onClearSelection?: () => void;
  onCenterNode?: (nodeId: string) => void;
  onFitView?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onResetView?: () => void;
  lassoActive?: boolean;
  onToggleLasso?: (active: boolean) => void;
  focusMode?: boolean;
  onToggleFocusMode?: (active: boolean) => void;
  currentLayout?: LayoutTypes;
  onLayoutChange?: (layout: LayoutTypes) => void;
  className?: string;
}

export function getEntityLucideIcon(type: EntityType) {
  switch (type) {
    case 'Person':
      return User;
    case 'Phone':
      return Phone;
    case 'BankAccount':
      return Landmark;
    case 'Vehicle':
      return Car;
    case 'Location':
      return MapPin;
    case 'Evidence':
      return FileText;
    default:
      return Network;
  }
}

export function GraphNavigation({
  nodes = MOCK_GRAPH_NODES,
  edges = MOCK_GRAPH_EDGES,
  selectedNodeIds = [],
  onSelectNode,
  onClearSelection,
  onCenterNode,
  onFitView,
  onZoomIn,
  onZoomOut,
  onResetView,
  lassoActive = false,
  onToggleLasso,
  focusMode = false,
  onToggleFocusMode,
  currentLayout = 'forceDirected2d',
  onLayoutChange,
  className = '',
}: GraphNavigationProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLayoutMenuOpen, setIsLayoutMenuOpen] = useState(false);
  const [activeFilterType, setActiveFilterType] = useState<EntityType | 'ALL'>('ALL');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const layoutMenuRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
      if (layoutMenuRef.current && !layoutMenuRef.current.contains(e.target as Node)) {
        setIsLayoutMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filtered nodes for autocomplete
  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((node) => {
      const type = (node.data?.type || 'Person') as EntityType;
      if (activeFilterType !== 'ALL' && type !== activeFilterType) {
        return false;
      }
      if (!q) return true;
      const label = (node.label || '').toLowerCase();
      const subLabel = (node.subLabel || '').toLowerCase();
      const title = (node.data?.title || '').toLowerCase();
      const subtitle = (node.data?.subtitle || '').toLowerCase();
      return (
        label.includes(q) ||
        subLabel.includes(q) ||
        title.includes(q) ||
        subtitle.includes(q) ||
        type.toLowerCase().includes(q)
      );
    });
  }, [nodes, searchQuery, activeFilterType]);

  const handleSelectAutocomplete = (nodeId: string) => {
    onSelectNode?.(nodeId);
    onCenterNode?.(nodeId);
    setIsSearchOpen(false);
    const node = nodes.find((n) => n.id === nodeId);
    if (node) {
      setSearchQuery(node.label || '');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isSearchOpen || filteredNodes.length === 0) {
      if (e.key === 'ArrowDown') {
        setIsSearchOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredNodes.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredNodes.length) % filteredNodes.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = filteredNodes[highlightedIndex];
      if (selected) {
        handleSelectAutocomplete(selected.id);
      }
    } else if (e.key === 'Escape') {
      setIsSearchOpen(false);
    }
  };

  const currentLayoutOption = useMemo(() => {
    return (
      GRAPH_LAYOUT_OPTIONS.find((opt) => opt.id === currentLayout) ||
      GRAPH_LAYOUT_OPTIONS[0]
    );
  }, [currentLayout]);

  const getLayoutIcon = (iconName: string) => {
    switch (iconName) {
      case 'Orbit':
        return <Orbit className="w-3.5 h-3.5" />;
      case 'CircleDot':
        return <CircleDot className="w-3.5 h-3.5" />;
      case 'Spline':
        return <Spline className="w-3.5 h-3.5" />;
      case 'GitFork':
        return <GitFork className="w-3.5 h-3.5" />;
      case 'Layers':
        return <Layers className="w-3.5 h-3.5" />;
      default:
        return <Network className="w-3.5 h-3.5" />;
    }
  };

  const entityTypesList: EntityType[] = [
    'Person',
    'Phone',
    'BankAccount',
    'Vehicle',
    'Location',
    'Evidence',
  ];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-900/90 backdrop-blur-md border border-slate-800 text-slate-100 rounded-xl shadow-2xl transition-all ${className}`}
    >
      {/* LEFT: Search with Autocomplete */}
      <div ref={searchContainerRef} className="relative flex-1 min-w-[260px] max-w-md">
        <div className="relative flex items-center">
          <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            placeholder="Search entities, phones, accounts, evidence..."
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
              setHighlightedIndex(0);
            }}
            onFocus={() => setIsSearchOpen(true)}
            onKeyDown={handleKeyDown}
            className="w-full pl-9 pr-8 py-1.5 bg-slate-800/80 hover:bg-slate-800 focus:bg-slate-950 text-sm text-slate-100 placeholder-slate-400 border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setIsSearchOpen(false);
              }}
              className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-200 rounded-sm"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {isSearchOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 max-h-80 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 divide-y divide-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
            {/* Quick Entity Type Filters */}
            <div className="p-2 bg-slate-950/60 flex items-center gap-1 overflow-x-auto text-[11px]">
              <button
                type="button"
                onClick={() => setActiveFilterType('ALL')}
                className={`px-2 py-0.5 rounded-full font-medium transition-colors ${
                  activeFilterType === 'ALL'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({nodes.length})
              </button>
              {entityTypesList.map((type) => {
                const count = nodes.filter((n) => n.data?.type === type).length;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActiveFilterType(type)}
                    className={`px-2 py-0.5 rounded-full font-medium transition-colors whitespace-nowrap ${
                      activeFilterType === type
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {type} ({count})
                  </button>
                );
              })}
            </div>

            {/* Result items */}
            {filteredNodes.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                No matching entities found in network
              </div>
            ) : (
              <div className="p-1 space-y-0.5">
                {filteredNodes.map((node, index) => {
                  const type = (node.data?.type || 'Person') as EntityType;
                  const Icon = getEntityLucideIcon(type);
                  const isHighlighted = index === highlightedIndex;
                  const isSelected = selectedNodeIds.includes(node.id);

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => handleSelectAutocomplete(node.id)}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors ${
                        isHighlighted
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-200 hover:bg-slate-800/60'
                      } ${isSelected ? 'ring-1 ring-sky-500/60 bg-sky-950/20' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="flex items-center justify-center w-7 h-7 rounded-md shrink-0 shadow-sm"
                          style={{ backgroundColor: `${ENTITY_COLORS[type]}25`, color: ENTITY_COLORS[type] }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate leading-tight">
                            {node.label || node.data?.title}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate leading-tight">
                            {node.subLabel || node.data?.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className="ml-2 px-1.5 py-0.5 text-[10px] font-mono font-medium rounded shrink-0 border"
                        style={{
                          borderColor: `${ENTITY_COLORS[type]}40`,
                          color: ENTITY_COLORS[type],
                          backgroundColor: `${ENTITY_COLORS[type]}15`,
                        }}
                      >
                        {ENTITY_BADGES[type]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT: Controls (Lasso, Focus, Layout, Zoom, Reset) */}
      <div className="flex items-center flex-wrap gap-2 text-xs">
        {/* Selection Chip */}
        {selectedNodeIds.length > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-sky-500/15 border border-sky-500/30 rounded-lg text-sky-300 font-medium animate-in fade-in">
            <span>{selectedNodeIds.length} selected</span>
            <button
              onClick={() => onClearSelection?.()}
              className="p-0.5 hover:text-white rounded"
              title="Clear selection"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Lasso Select Toggle */}
        <button
          type="button"
          onClick={() => onToggleLasso?.(!lassoActive)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-all ${
            lassoActive
              ? 'bg-sky-500 text-white border-sky-400 shadow-md shadow-sky-500/25 ring-2 ring-sky-400/40'
              : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
          }`}
          title="Toggle Lasso Multiselect"
        >
          <LassoSelect className="w-3.5 h-3.5" />
          <span>Lasso</span>
        </button>

        {/* Focus Mode Toggle */}
        <button
          type="button"
          onClick={() => onToggleFocusMode?.(!focusMode)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-all ${
            focusMode
              ? 'bg-violet-600 text-white border-violet-400 shadow-md shadow-violet-600/25 ring-2 ring-violet-400/40'
              : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
          }`}
          title="Isolate selected node & direct neighborhood"
        >
          <Focus className="w-3.5 h-3.5" />
          <span>Focus Mode</span>
          {focusMode && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
        </button>

        {/* Layout Switcher Dropdown */}
        <div ref={layoutMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsLayoutMenuOpen(!isLayoutMenuOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-white rounded-lg font-medium transition-colors"
            title="Switch Graph Layout"
          >
            {getLayoutIcon(currentLayoutOption.iconName)}
            <span className="hidden sm:inline">{currentLayoutOption.label}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {isLayoutMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-64 p-1 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                Network Layouts
              </div>
              <div className="mt-1 space-y-0.5">
                {GRAPH_LAYOUT_OPTIONS.map((opt) => {
                  const isCurrent = opt.id === currentLayout;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onLayoutChange?.(opt.id);
                        setIsLayoutMenuOpen(false);
                      }}
                      className={`w-full flex items-start gap-2.5 p-2 rounded-lg text-left transition-colors ${
                        isCurrent
                          ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="mt-0.5 p-1 rounded bg-slate-800 text-slate-200 shrink-0">
                        {getLayoutIcon(opt.iconName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold">{opt.label}</p>
                          {isCurrent && <Check className="w-3.5 h-3.5 text-sky-400" />}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Camera Quick Buttons */}
        <div className="flex items-center border border-slate-700 bg-slate-800/80 rounded-lg overflow-hidden divide-x divide-slate-700">
          <button
            type="button"
            onClick={() => onZoomIn?.()}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onZoomOut?.()}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onFitView?.()}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Fit Graph to View"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onResetView?.()}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Reset View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Network Count Pill */}
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800/50 border border-slate-700/60 rounded-lg text-[11px] text-slate-400 font-mono">
          <span>{nodes.length} Nodes</span>
          <span>•</span>
          <span>{edges.length} Edges</span>
        </div>
      </div>
    </div>
  );
}
