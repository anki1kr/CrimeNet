'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  GraphCanvas,
  GraphCanvasRef,
  SphereWithIcon,
  useSelection,
  type LayoutTypes,
} from 'reagraph';
import {
  ShieldAlert,
  X,
  Crosshair,
  ChevronUp,
  ChevronDown,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  CrimeGraphEdge,
  CrimeGraphNode,
  EntityType,
  ENTITY_COLORS,
  ENTITY_ICONS,
} from '../../types';

import { GraphNavigation, getEntityLucideIcon } from '../navigation/graph-navigation';
import { crimeGraphTheme } from './graph-theme';

export interface GraphEngineProps {
  nodes?: CrimeGraphNode[];
  edges?: CrimeGraphEdge[];
  initialSelectedId?: string;
  onNodeSelect?: (node: CrimeGraphNode | null) => void;
  onEdgeSelect?: (edge: CrimeGraphEdge | null) => void;
  className?: string;
  showNavigation?: boolean;
  /** Turn off where the page has its own inspector panel. */
  showInspector?: boolean;
}

export function GraphEngine({
  nodes: initialNodes = [],
  edges: initialEdges = [],
  initialSelectedId,
  onNodeSelect,
  onEdgeSelect,
  className = '',
  showNavigation = true,
  showInspector = true,
}: GraphEngineProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>(
    initialSelectedId ? [initialSelectedId] : []
  );
  const [lassoActive, setLassoActive] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [currentLayout, setCurrentLayout] = useState<LayoutTypes>('forceDirected2d');
  const [isLegendOpen, setIsLegendOpen] = useState(true);
  const [activeLegendFilter, setActiveLegendFilter] = useState<EntityType | null>(null);

  const canvasRef = useRef<GraphCanvasRef | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  // Compute focus neighborhood (1-hop connected nodes)
  const focusedNeighborhoodIds = useMemo(() => {
    if (!focusMode || selectedNodeIds.length === 0) return null;
    const set = new Set<string>(selectedNodeIds);
    initialEdges.forEach((edge) => {
      if (selectedNodeIds.includes(edge.source)) set.add(edge.target);
      if (selectedNodeIds.includes(edge.target)) set.add(edge.source);
    });
    return set;
  }, [focusMode, selectedNodeIds, initialEdges]);

  // Filtered nodes and edges for display
  const { displayNodes, displayEdges } = useMemo(() => {
    let nodes = initialNodes;
    let edges = initialEdges;

    if (activeLegendFilter) {
      nodes = nodes.filter((n) => n.data?.type === activeLegendFilter);
      const validNodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => validNodeIds.has(e.source) && validNodeIds.has(e.target));
    }

    if (focusedNeighborhoodIds) {
      nodes = nodes.filter((n) => focusedNeighborhoodIds.has(n.id));
      const validNodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => validNodeIds.has(e.source) && validNodeIds.has(e.target));
    }

    return { displayNodes: nodes, displayEdges: edges };
  }, [initialNodes, initialEdges, activeLegendFilter, focusedNeighborhoodIds]);

  // Selected node object for inspector card
  const activeSelectedNode = useMemo(() => {
    if (selectedNodeIds.length === 0) return null;
    return initialNodes.find((n) => n.id === selectedNodeIds[0]) || null;
  }, [selectedNodeIds, initialNodes]);

  // Actives array for highlighting connected edges
  const actives = useMemo(() => {
    if (selectedNodeIds.length === 0) return [];
    const activeIds: string[] = [...selectedNodeIds];
    initialEdges.forEach((edge) => {
      if (selectedNodeIds.includes(edge.source) || selectedNodeIds.includes(edge.target)) {
        activeIds.push(edge.id, edge.source, edge.target);
      }
    });
    return Array.from(new Set(activeIds));
  }, [selectedNodeIds, initialEdges]);

  const { selections, onNodeClick, onCanvasClick, onLassoEnd } = useSelection({
    ref: canvasRef,
    nodes: displayNodes,
    edges: displayEdges,
    selections: selectedNodeIds,
    actives,
    onSelection: (s) => {
      setSelectedNodeIds(s);
      const firstNode = initialNodes.find((n) => n.id === s[0]);
      onNodeSelect?.(firstNode || null);
    },
  });

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      setSelectedNodeIds([nodeId]);
      const node = initialNodes.find((n) => n.id === nodeId);
      onNodeSelect?.(node || null);
    },
    [initialNodes, onNodeSelect]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedNodeIds([]);
    onNodeSelect?.(null);
  }, [onNodeSelect]);

  const handleToggleFocus = useCallback(
    (enabled: boolean) => {
      setFocusMode(enabled);
      if (enabled && selectedNodeIds.length === 0 && displayNodes.length > 0) {
        setSelectedNodeIds([displayNodes[0].id]);
      }
    },
    [selectedNodeIds, displayNodes]
  );

  const legendEntityTypes = (
    ['Person', 'Phone', 'BankAccount', 'Vehicle', 'Location', 'Evidence'] as EntityType[]
  ).filter((type) => initialNodes.some((n) => n.data?.type === type));

  if (!isMounted) {
    return (
      <div
        className={`w-full h-[600px] flex flex-col items-center justify-center bg-slate-950 border border-slate-800 rounded-xl relative overflow-hidden ${className}`}
      >
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div className="w-8 h-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Initializing Knowledge Graph Engine...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-[650px] min-h-[500px] border border-slate-800 rounded-xl overflow-hidden bg-[#090D16] select-none ${className}`}
    >
      {/* TOP FLOATING NAVIGATION BAR */}
      {showNavigation && (
        <div className="absolute top-3 left-3 right-3 z-30 pointer-events-auto">
          <GraphNavigation
            nodes={initialNodes}
            edges={initialEdges}
            selectedNodeIds={selectedNodeIds}
            onSelectNode={handleSelectNode}
            onClearSelection={handleClearSelection}
            onCenterNode={(id) => canvasRef.current?.centerGraph([id])}
            onFitView={() => canvasRef.current?.fitNodesInView()}
            onZoomIn={() => canvasRef.current?.fitNodesInView(selectedNodeIds.length ? selectedNodeIds : undefined)}
            onZoomOut={() => canvasRef.current?.fitNodesInView()}
            onResetView={() => canvasRef.current?.centerGraph()}
            lassoActive={lassoActive}
            onToggleLasso={setLassoActive}
            focusMode={focusMode}
            onToggleFocusMode={handleToggleFocus}
            currentLayout={currentLayout}
            onLayoutChange={setCurrentLayout}
          />
        </div>
      )}

      {/* FOCUS MODE BANNER */}
      {focusMode && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1 bg-violet-950/80 border border-violet-500/50 backdrop-blur-md rounded-full text-violet-200 text-xs shadow-lg animate-in fade-in">
          <Crosshair className="w-3.5 h-3.5 text-violet-400 animate-spin-slow" />
          <span>Focus Mode: Showing {displayNodes.length} connected entities</span>
          <button onClick={() => setFocusMode(false)} className="ml-1 text-violet-300 hover:text-white">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* MAIN 3D / 2D GRAPH CANVAS */}
      <div className="w-full h-full">
        {displayNodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-2">
            <ShieldAlert className="w-8 h-8 text-slate-500" />
            <p className="text-sm">No graph entities match active filters.</p>
            <button
              onClick={() => {
                setActiveLegendFilter(null);
                setFocusMode(false);
              }}
              className="text-xs text-sky-400 hover:underline mt-1"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <GraphCanvas
            ref={canvasRef}
            nodes={displayNodes}
            edges={displayEdges}
            selections={selections}
            actives={actives}
            theme={crimeGraphTheme}
            layoutType={currentLayout}
            animated={true}
            draggable={true}
            lassoType={lassoActive ? 'all' : 'none'}
            onLassoEnd={onLassoEnd}
            onNodeClick={(node) => {
              onNodeClick?.(node as any);
              const found = initialNodes.find((n) => n.id === node.id);
              onNodeSelect?.(found || null);
            }}
            onEdgeClick={(edge) => {
              const found = initialEdges.find((e) => e.id === edge.id);
              onEdgeSelect?.(found || null);
            }}
            onCanvasClick={(e) => {
              onCanvasClick?.(e);
              handleClearSelection();
            }}
            renderNode={(nodeProps) => {
              const type = (nodeProps.node.data?.type || 'Person') as EntityType;
              const icon = ENTITY_ICONS[type] || ENTITY_ICONS.Person;
              return <SphereWithIcon {...nodeProps} image={icon} />;
            }}
          />
        )}
      </div>

      {/* BOTTOM-LEFT: COLLAPSIBLE ENCODINGS LEGEND */}
      <div className="absolute bottom-3 left-3 z-20 max-w-xs bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-xl shadow-xl overflow-hidden transition-all">
        <div
          onClick={() => setIsLegendOpen(!isLegendOpen)}
          className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-xs font-semibold text-slate-200">Entity Encodings</span>
          </div>
          {isLegendOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronUp className="w-3.5 h-3.5 text-slate-400" />}
        </div>

        {isLegendOpen && (
          <div className="p-2.5 pt-0 space-y-1 text-xs border-t border-slate-800/80 animate-in fade-in">
            <div className="grid grid-cols-2 gap-1.5 pt-1.5">
              {legendEntityTypes.map((type) => {
                const Icon = getEntityLucideIcon(type);
                const count = initialNodes.filter((n) => n.data?.type === type).length;
                const isFiltered = activeLegendFilter === type;

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActiveLegendFilter(isFiltered ? null : type)}
                    className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors ${
                      isFiltered
                        ? 'bg-slate-800 border-sky-400 ring-1 ring-sky-400/40 text-white'
                        : 'border-slate-800/60 hover:bg-slate-800/60 text-slate-300'
                    }`}
                  >
                    <div
                      className="flex items-center justify-center w-5 h-5 rounded-md shrink-0 shadow-sm"
                      style={{ backgroundColor: `${ENTITY_COLORS[type]}25`, color: ENTITY_COLORS[type] }}
                    >
                      <Icon className="w-3 h-3" />
                    </div>
                    <div className="min-w-0 flex-1 flex items-center justify-between text-[11px] leading-tight">
                      <span className="font-medium truncate">{type}</span>
                      <span className="text-slate-500 font-mono text-[10px] ml-1">{count}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {activeLegendFilter && (
              <div className="pt-1 text-center">
                <button
                  onClick={() => setActiveLegendFilter(null)}
                  className="text-[10px] text-sky-400 hover:underline"
                >
                  Clear filter ({activeLegendFilter})
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: ENTITY INSPECTOR OVERLAY CARD */}
      {showInspector && activeSelectedNode && (
        <div className="absolute top-20 right-3 z-20 w-80 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-3.5 text-slate-100 animate-in fade-in slide-in-from-right-2 duration-150">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {(() => {
                const type = (activeSelectedNode.data?.type || 'Person') as EntityType;
                const Icon = getEntityLucideIcon(type);
                return (
                  <div
                    className="flex items-center justify-center w-9 h-9 rounded-lg shrink-0 shadow-md"
                    style={{
                      backgroundColor: `${ENTITY_COLORS[type]}25`,
                      color: ENTITY_COLORS[type],
                      border: `1px solid ${ENTITY_COLORS[type]}50`,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                );
              })()}
              <div>
                <h4 className="text-xs font-bold leading-tight truncate max-w-[180px]">
                  {activeSelectedNode.label || activeSelectedNode.data?.title}
                </h4>
                <p className="text-[11px] text-slate-400 leading-tight">
                  {activeSelectedNode.subLabel || activeSelectedNode.data?.subtitle}
                </p>
              </div>
            </div>
            <button
              onClick={handleClearSelection}
              className="text-slate-400 hover:text-white p-1 rounded-md"
              title="Close Inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 space-y-2 text-xs border-t border-slate-800 pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Entity Type:</span>
              <span
                className="px-2 py-0.5 font-mono text-[10px] rounded font-semibold border"
                style={{
                  color: ENTITY_COLORS[activeSelectedNode.data?.type as EntityType],
                  borderColor: `${ENTITY_COLORS[activeSelectedNode.data?.type as EntityType]}50`,
                  backgroundColor: `${ENTITY_COLORS[activeSelectedNode.data?.type as EntityType]}15`,
                }}
              >
                {activeSelectedNode.data?.type || 'Entity'}
              </span>
            </div>

            {activeSelectedNode.data?.status && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="px-1.5 py-0.5 bg-slate-800 text-amber-400 font-mono text-[10px] rounded font-medium border border-amber-500/30">
                  {activeSelectedNode.data.status}
                </span>
              </div>
            )}

            {activeSelectedNode.data?.riskScore !== undefined && (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-400">Risk Assessment:</span>
                  <span className="font-semibold text-rose-400">{activeSelectedNode.data.riskScore}/100</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-rose-500 h-1.5 rounded-full"
                    style={{ width: `${activeSelectedNode.data.riskScore}%` }}
                  />
                </div>
              </div>
            )}

            {activeSelectedNode.data?.details && (
              <div className="pt-1 space-y-1 text-[11px] bg-slate-950/60 p-2 rounded-lg border border-slate-800/80 font-mono">
                {Object.entries(activeSelectedNode.data.details).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="text-slate-400 capitalize">{k}:</span>
                    <span className="text-slate-200 truncate">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              onClick={() => canvasRef.current?.centerGraph([activeSelectedNode.id])}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Center</span>
            </button>
            <button
              onClick={() => setFocusMode(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-violet-600/80 hover:bg-violet-600 text-white rounded-lg text-xs font-medium transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Focus 1-Hop</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
