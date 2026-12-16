'use client';

import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Car, FileText, Landmark, MapPin, Phone, User } from 'lucide-react';
import { isInferred } from '@/features/people/lib/identity';
import { NODE_HEIGHT, NODE_WIDTH } from '../layout';
import { NODE_KINDS, type ChartNode, type NodeKind } from '../types';

export const NODE_ICONS: Record<NodeKind, React.ComponentType<{ className?: string }>> = {
    person: User,
    phone: Phone,
    account: Landmark,
    vehicle: Car,
    location: MapPin,
    evidence: FileText,
};

export type EntityFlowNode = Node<{ node: ChartNode; dim: boolean; picked: boolean }, 'entity'>;

/** Lines are drawn between box edges by the edge itself, so both handles sit unseen in the middle. */
const HIDDEN = { left: '50%', top: '50%', opacity: 0, pointerEvents: 'none' as const };

export function EntityNode({ data }: NodeProps<EntityFlowNode>) {
    const { node, dim, picked } = data;
    const Icon = NODE_ICONS[node.kind];
    const code = node.kind === 'phone' || node.kind === 'account' || node.kind === 'vehicle';
    const inferred = isInferred(node.identitySource);
    const border = picked ? 'border-white ring-2 ring-white' : inferred ? 'border-dashed border-attention' : 'border-[#4A5C8A]';
    return (
        <div
            title={`${NODE_KINDS[node.kind]}: ${node.label}${inferred ? ' (inferred from a FIR, not confirmed)' : ''}`}
            style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
            className={`flex items-center gap-2 border bg-[#1C2A48] px-3 text-[#E6EAF3] transition-opacity ${node.kind === 'person' ? 'rounded-full' : 'rounded-md'} ${border} ${dim ? 'opacity-25' : ''}`}
        >
            <Icon className="h-4 w-4 shrink-0 text-[#8AA2FF]" />
            <span className="min-w-0">
                <span className={`block truncate text-sm font-medium leading-5 ${code ? 'font-mono' : ''}`}>{node.label}</span>
                <span className="block truncate text-[11px] leading-4 text-[#A3AEC6]">{inferred ? 'Inferred name' : (node.detail ?? NODE_KINDS[node.kind])}</span>
            </span>
            <Handle type="target" position={Position.Left} style={HIDDEN} isConnectable={false} />
            <Handle type="source" position={Position.Right} style={HIDDEN} isConnectable={false} />
        </div>
    );
}
