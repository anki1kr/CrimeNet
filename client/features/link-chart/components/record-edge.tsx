'use client';

import { BaseEdge, useInternalNode, type Edge, type EdgeProps, type InternalNode } from '@xyflow/react';
import { NODE_HEIGHT, NODE_WIDTH } from '../layout';

export type RecordFlowEdge = Edge<
    { text: string; colour: string; width: number; dash?: string; bend: number; dim: boolean; strong: boolean },
    'record'
>;

function box(node: InternalNode) {
    const width = node.measured.width ?? NODE_WIDTH;
    const height = node.measured.height ?? NODE_HEIGHT;
    const { x, y } = node.internals.positionAbsolute;
    return { x: x + width / 2, y: y + height / 2, halfWidth: width / 2, halfHeight: height / 2 };
}

/** Where the line from a box's middle towards a point leaves the box. */
function rim(from: ReturnType<typeof box>, towards: { x: number; y: number }) {
    const dx = towards.x - from.x;
    const dy = towards.y - from.y;
    const scale = Math.min(from.halfWidth / (Math.abs(dx) || 1), from.halfHeight / (Math.abs(dy) || 1), 1);
    return { x: from.x + dx * scale, y: from.y + dy * scale };
}

/** A line between two boxes. Several lines between the same pair bow apart so each can be picked. */
export function RecordEdge({ id, source, target, data, markerEnd }: EdgeProps<RecordFlowEdge>) {
    const from = useInternalNode(source);
    const to = useInternalNode(target);
    if (!from || !to || !data) return null;

    const a = box(from);
    const b = box(to);
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const control = {
        x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * data.bend,
        y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * data.bend,
    };
    const start = rim(a, control);
    const end = rim(b, control);

    return (
        <BaseEdge
            id={id}
            path={`M ${start.x},${start.y} Q ${control.x},${control.y} ${end.x},${end.y}`}
            markerEnd={markerEnd}
            interactionWidth={18}
            label={data.text}
            labelX={0.25 * start.x + 0.5 * control.x + 0.25 * end.x}
            labelY={0.25 * start.y + 0.5 * control.y + 0.25 * end.y}
            labelStyle={{ fill: '#E6EAF3', fontSize: 11, opacity: data.dim ? 0.15 : 1 }}
            labelBgStyle={{ fill: '#101A33', opacity: data.dim ? 0.3 : 0.92 }}
            labelBgPadding={[4, 2]}
            style={{
                stroke: data.strong ? '#FFFFFF' : data.colour,
                strokeWidth: data.strong ? data.width + 1.4 : data.width,
                strokeDasharray: data.dash,
                opacity: data.dim ? 0.12 : 1,
            }}
        />
    );
}
