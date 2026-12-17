/** Where each thing sits. ELK does the work; the chart only draws. */
import ELK from 'elkjs/lib/elk.bundled.js';

export type LayoutMode = 'web' | 'flow';
export type Positions = Record<string, { x: number; y: number }>;

export const NODE_WIDTH = 140;
export const NODE_HEIGHT = 130;

const OPTIONS: Record<LayoutMode, Record<string, string>> = {
    web: {
        'elk.algorithm': 'stress',
        'elk.stress.desiredEdgeLength': '210',
        'elk.separateConnectedComponents': 'true',
        // Unconnected groups are packed side by side, since a screen is wider than it is tall.
        'elk.aspectRatio': '1.7',
        'elk.spacing.nodeNode': '20',
        'elk.spacing.componentComponent': '30',
    },
    flow: {
        'elk.algorithm': 'layered',
        'elk.direction': 'RIGHT',
        'elk.layered.spacing.nodeNodeBetweenLayers': '110',
        'elk.spacing.nodeNode': '10',
    },
};

export async function layout(ids: string[], links: Array<{ source: string; target: string }>, mode: LayoutMode): Promise<Positions> {
    const graph = await new ELK().layout({
        id: 'root',
        layoutOptions: OPTIONS[mode],
        children: ids.map((id) => ({ id, width: NODE_WIDTH, height: NODE_HEIGHT })),
        edges: links.map((link, index) => ({ id: `e${index}`, sources: [link.source], targets: [link.target] })),
    });
    return Object.fromEntries((graph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]));
}
