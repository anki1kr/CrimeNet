'use client';

import { useEffect, useMemo } from 'react';
import {
    Background, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, useNodesInitialized, useNodesState, useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { EntityNode, type EntityFlowNode } from './entity-node';
import { RecordEdge, type RecordFlowEdge } from './record-edge';
import type { Positions } from '../layout';
import { linkLabel, type ChartView } from '../model';
import { LINK_KINDS, lineStyle } from '../types';

const nodeTypes = { entity: EntityNode };
const edgeTypes = { record: RecordEdge };
const BEND = 46;

export interface CanvasProps {
    view: ChartView;
    positions: Positions;
    pickedNode: string | null;
    pickedLink: string | null;
    /** When set, everything outside it is dimmed. */
    lit: { nodes: ReadonlySet<string>; links: ReadonlySet<string> } | null;
    /** Bring this node into the middle. */
    centreOn: string | null;
    onPickNode: (id: string) => void;
    onPickLink: (id: string) => void;
    onClear: () => void;
}

function Canvas({ view, positions, pickedNode, pickedLink, lit, centreOn, onPickNode, onPickLink, onClear }: CanvasProps) {
    const { fitView } = useReactFlow();
    const wanted = useMemo<EntityFlowNode[]>(
        () =>
            view.nodes.map((node) => ({
                id: node.id,
                type: 'entity',
                position: positions[node.id] ?? { x: 0, y: 0 },
                data: { node, picked: node.id === pickedNode, dim: lit !== null && !lit.nodes.has(node.id) },
                ariaLabel: node.label,
            })),
        [view.nodes, positions, pickedNode, lit],
    );
    const [nodes, setNodes, onNodesChange] = useNodesState<EntityFlowNode>(wanted);

    // Keep a box where the officer dragged it.
    useEffect(() => {
        setNodes((current) => {
            const before = new Map(current.map((n) => [n.id, n]));
            return wanted.map((n) => {
                const old = before.get(n.id);
                return old ? { ...old, data: n.data } : n;
            });
        });
    }, [wanted, setNodes]);

    const shown = view.nodes.length;
    // Fitting before the boxes are measured leaves the outer ones cut off.
    const measured = useNodesInitialized();
    useEffect(() => {
        const timer = setTimeout(() => void fitView({ padding: '10%', duration: 250, maxZoom: 1.2 }), 60);
        return () => clearTimeout(timer);
    }, [positions, shown, measured, fitView]);

    useEffect(() => {
        if (centreOn) void fitView({ nodes: [{ id: centreOn }], duration: 300, maxZoom: 1.2 });
    }, [centreOn, fitView]);

    const edges = useMemo<RecordFlowEdge[]>(() => {
        const pairOf = (source: string, target: string) => [source, target].sort().join('|');
        const pairs = new Map<string, number>();
        for (const link of view.links) {
            const pair = pairOf(link.source, link.target);
            pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
        }
        const used = new Map<string, number>();
        return view.links.map((link) => {
            const pair = pairOf(link.source, link.target);
            const index = used.get(pair) ?? 0;
            used.set(pair, index + 1);
            const spread = (index - (pairs.get(pair)! - 1) / 2) * BEND;
            const style = lineStyle(link);
            const strong = link.id === pickedLink || (lit?.links.has(link.id) ?? false);
            return {
                id: link.id,
                type: 'record',
                source: link.source,
                target: link.target,
                markerEnd: LINK_KINDS[link.kind].directed
                    ? { type: MarkerType.ArrowClosed, color: strong ? '#FFFFFF' : style.colour, width: 16, height: 16 }
                    : undefined,
                data: {
                    text: linkLabel(link),
                    colour: style.colour,
                    width: style.width,
                    dash: style.dash,
                    // The bow is measured against the pair, not the arrow, so two directions part company.
                    bend: link.source < link.target ? spread : -spread,
                    strong,
                    dim: lit !== null && !lit.links.has(link.id),
                },
            };
        });
    }, [view.links, pickedLink, lit]);

    return (
        <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onNodeClick={(_, node) => onPickNode(node.id)}
            onEdgeClick={(_, edge) => onPickLink(edge.id)}
            onPaneClick={onClear}
            nodesConnectable={false}
            minZoom={0.1}
            className="!bg-canvas [--xy-attribution-background-color:transparent] [--xy-controls-button-background-color:#1C2A48] [--xy-controls-button-background-color-hover:#24345C] [--xy-controls-button-color:#E6EAF3] [--xy-controls-button-color-hover:#FFFFFF] [--xy-controls-button-border-color:#3A4A70] [&_.react-flow__attribution_a]:!text-[#A3AEC6]"
        >
            <Background color="#2C3D66" gap={24} />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor="#4A5C8A" maskColor="rgba(16,26,51,0.75)" style={{ background: '#14203A' }} />
        </ReactFlow>
    );
}

export function ChartCanvas(props: CanvasProps) {
    return (
        <ReactFlowProvider>
            <Canvas {...props} />
        </ReactFlowProvider>
    );
}
