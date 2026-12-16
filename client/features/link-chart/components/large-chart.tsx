'use client';

import { GraphEngine } from '@/features/graph/components/engine/graph-engine';
import type { EntityType } from '@/features/graph/types';
import { linkLabel, type ChartView } from '../model';
import type { NodeKind } from '../types';

const TYPES: Record<NodeKind, EntityType> = {
    person: 'Person',
    phone: 'Phone',
    account: 'BankAccount',
    vehicle: 'Vehicle',
    location: 'Location',
    evidence: 'Evidence',
};

/** The same chart drawn with WebGL, for cases too large to draw box by box. */
export function LargeChart({ view, onPickNode }: { view: ChartView; onPickNode: (id: string) => void }) {
    return (
        <GraphEngine
            nodes={view.nodes.map((n) => ({ id: n.id, label: n.label, data: { type: TYPES[n.kind], title: n.label } }))}
            edges={view.links.map((l) => ({ id: l.id, source: l.source, target: l.target, label: linkLabel(l) }))}
            showInspector={false}
            onNodeSelect={(node) => node && onPickNode(node.id)}
        />
    );
}
