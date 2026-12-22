'use client';

import { AlertTriangle, ArrowLeftRight, CalendarClock, GitBranch, Network, Star } from 'lucide-react';
import type { Analysis, Flag } from '../analysis';
import { KIND_COLOUR, groupColour } from '../look';
import { NODE_KINDS, type ChartNode } from '../types';
import { NODE_ICONS } from './entity-node';
import { compactRupees } from '../model';

const FLAG_LOOK: Record<Flag['kind'], { icon: React.ComponentType<{ className?: string }>; name: string; tone: string }> = {
    'new-contact': { icon: CalendarClock, name: 'New contact', tone: 'text-[#5B21B6] bg-[#EDE9FE]' },
    'pass-through': { icon: ArrowLeftRight, name: 'Money passes through', tone: 'text-[#B45309] bg-[#FEF3C7]' },
    bridge: { icon: GitBranch, name: 'Bridge', tone: 'text-[#9F1239] bg-[#FFE4E6]' },
    hub: { icon: Network, name: 'Busy contact', tone: 'text-[#1D4ED8] bg-[#DBEAFE]' },
    shared: { icon: Network, name: 'Shared', tone: 'text-[#1D4ED8] bg-[#DBEAFE]' },
};

function Tile({ value, label }: { value: string; label: string }) {
    return (
        <div className="rounded-lg border bg-background px-3 py-2">
            <div className="text-lg font-semibold leading-6 tabular-nums">{value}</div>
            <div className="text-[11px] text-muted-foreground">{label}</div>
        </div>
    );
}

/** What the chart says about the whole case, shown while nothing on it is picked. */
export function ChartInsights({ nodes, analysis, onFocus, onShowGroup }: {
    nodes: ChartNode[];
    analysis: Analysis;
    onFocus: (id: string) => void;
    onShowGroup: (members: string[]) => void;
}) {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const { stats } = analysis;
    const key = analysis.ranked.slice(0, 5).map((id) => byId.get(id)!).filter(Boolean);
    const top = key[0] ? analysis.metrics.get(key[0].id)!.influence || 1 : 1;

    return (
        <div className="space-y-5">
            <section aria-label="Case at a glance">
                <h3 className="mb-2 text-sm font-semibold">At a glance</h3>
                <div className="grid grid-cols-3 gap-2">
                    <Tile value={String(stats.people)} label="People" />
                    <Tile value={String(stats.phones)} label="Phones" />
                    <Tile value={String(stats.accounts)} label="Accounts" />
                    <Tile value={String(stats.groups)} label="Groups" />
                    <Tile value={String(stats.calls)} label="Calls" />
                    <Tile value={stats.moved > 0 ? compactRupees.format(stats.moved) : '0'} label="Money moved" />
                </div>
            </section>

            {key.length > 0 && (
                <section aria-label="Most central">
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                        <Star className="h-4 w-4 text-[#D97706]" /> Most central
                    </h3>
                    <ol className="space-y-1.5">
                        {key.map((node, index) => {
                            const m = analysis.metrics.get(node.id)!;
                            const Icon = NODE_ICONS[node.kind];
                            const touched = m.group >= 0 ? groupColour(m.group) : KIND_COLOUR[node.kind];
                            return (
                                <li key={node.id}>
                                    <button type="button" onClick={() => onFocus(node.id)} className="w-full rounded-lg border px-2.5 py-1.5 text-left hover:bg-muted">
                                        <span className="flex items-center gap-2">
                                            <span className="w-4 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                                            <Icon className="h-4 w-4 shrink-0" />
                                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                                {analysis.owners.get(node.id) ?? node.label}
                                                {analysis.owners.has(node.id) && <span className="ml-1.5 font-normal text-muted-foreground">{node.label}</span>}
                                            </span>
                                            <span className="text-xs text-muted-foreground">{m.degree} links</span>
                                        </span>
                                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                                            <span className="block h-full rounded-full" style={{ width: `${Math.max(6, (m.influence / top) * 100)}%`, background: touched }} />
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            )}

            {analysis.groups.length > 0 && (
                <section aria-label="Groups">
                    <h3 className="mb-2 text-sm font-semibold">Groups found</h3>
                    <ul className="space-y-1.5">
                        {analysis.groups.slice(0, 6).map((group) => {
                            const leader = byId.get(group.leader);
                            const kinds = new Map<string, number>();
                            for (const id of group.members) {
                                const kind = byId.get(id)?.kind;
                                if (kind) kinds.set(NODE_KINDS[kind], (kinds.get(NODE_KINDS[kind]) ?? 0) + 1);
                            }
                            return (
                                <li key={group.index}>
                                    <button type="button" onClick={() => onShowGroup(group.members)} className="flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left hover:bg-muted">
                                        <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: groupColour(group.index) }} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">Around {leader?.label ?? 'one box'}</span>
                                            <span className="block truncate text-[11px] text-muted-foreground">
                                                {[...kinds].map(([name, count]) => `${count} ${name.toLowerCase()}${count > 1 ? 's' : ''}`).join(', ')}
                                            </span>
                                        </span>
                                        <span className="text-xs text-muted-foreground">Show</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            <section aria-label="Worth a look">
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                    <AlertTriangle className="h-4 w-4 text-[#DC2626]" /> Worth a look
                </h3>
                {analysis.flags.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nothing on this chart stands out yet.</p>
                ) : (
                    <ul className="space-y-1.5">
                        {analysis.flags.slice(0, 6).map((flag) => {
                            const look = FLAG_LOOK[flag.kind];
                            const Icon = look.icon;
                            return (
                                <li key={`${flag.kind}:${flag.nodeId}:${flag.title}`}>
                                    <button type="button" onClick={() => onFocus(flag.nodeId)} className="w-full rounded-lg border px-2.5 py-2 text-left hover:bg-muted">
                                        <span className={`mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${look.tone}`}>
                                            <Icon className="h-3 w-3" /> {look.name}
                                        </span>
                                        <span className="block text-sm font-medium">{flag.title}</span>
                                        <span className="block text-xs text-muted-foreground">{flag.detail}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
}
