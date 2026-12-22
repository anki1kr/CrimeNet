'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useCaseGraph } from '@/features/graph/api/use-case-graph';
import { FileSheet } from '@/features/evidence/components/detail/file-sheet';
import { useChart } from '../api/use-chart';
import { analyse } from '../analysis';
import { findingsFor } from '../findings';
import { layout, type LayoutMode, type Positions } from '../layout';
import { DEFAULT_STYLE, KIND_COLOUR, groupColour, type ChartStyle } from '../look';
import { EVERYTHING, shortestPath, timeSpan, visibleChart, type Path, type ViewOptions } from '../model';
import { NODE_KINDS, type CaseChartData, type ChartLink, type NodeKind } from '../types';
import { ChartInsights } from './chart-insights';
import { ChartInspector } from './chart-inspector';
import { ChartToolbar } from './chart-toolbar';

const ChartCanvas = dynamic(() => import('./chart-canvas').then((m) => m.ChartCanvas), { ssr: false });
const LargeChart = dynamic(() => import('./large-chart').then((m) => m.LargeChart), { ssr: false });

/** Past this many boxes the WebGL view takes over, which stays responsive where separate elements do not. */
export const LARGE_CHART = 300;

export function LinkChart({ caseId }: { caseId: string }) {
    const chart = useChart(caseId);
    const analysis = useCaseGraph(caseId);
    const [mode, setMode] = useState<LayoutMode>('web');
    const [options, setOptions] = useState<ViewOptions>(EVERYTHING);
    const [filesHidden, setFilesHidden] = useState(false);
    const [placed, setPlaced] = useState<{ key: string; positions: Positions } | null>(null);
    const [pickedNode, setPickedNode] = useState<string | null>(null);
    const [pickedLink, setPickedLink] = useState<string | null>(null);
    const [pathFrom, setPathFrom] = useState<string | null>(null);
    const [pathTo, setPathTo] = useState<string | null>(null);
    const [centreOn, setCentreOn] = useState<string | null>(null);
    const [file, setFile] = useState<CaseChartData['evidence'][number] | null>(null);
    const [style, setStyle] = useState<ChartStyle>(DEFAULT_STYLE);

    const predictions = analysis.predictions.status === 'ready' ? analysis.predictions.data : null;
    const all = useMemo(() => {
        const nodes = chart.data?.nodes ?? [];
        const ids = new Set(nodes.map((n) => n.id));
        const suggested: ChartLink[] = (predictions ?? [])
            .filter(({ data }) => ids.has(data.node1Id) && ids.has(data.node2Id))
            .map(({ data }) => ({
                id: `predicted:${data.node1Id}>${data.node2Id}`,
                source: data.node1Id,
                target: data.node2Id,
                kind: 'predicted',
                note: null,
                confirmed: false,
                evidenceIds: [],
                events: [],
            }));
        return { nodes, links: [...(chart.data?.links ?? []), ...suggested] };
    }, [chart.data, predictions]);

    const large = all.nodes.length > LARGE_CHART;
    // Positions come from the whole chart, so filtering never makes things jump about.
    const key = `${mode}:${all.nodes.length}:${all.links.length}`;
    useEffect(() => {
        if (large || all.nodes.length === 0) return;
        let current = true;
        void layout(all.nodes.map((n) => n.id), all.links, mode).then((positions) => {
            if (current) setPlaced({ key, positions });
        });
        return () => { current = false; };
    }, [all, mode, key, large]);

    // Files and the lines that name people in them crowd a busy chart, so they start hidden there.
    if (!filesHidden && all.nodes.length > 12) {
        setFilesHidden(true);
        setOptions((o) => ({ ...o, hiddenNodes: new Set([...o.hiddenNodes, 'evidence' as const]), hiddenLinks: new Set([...o.hiddenLinks, 'named-in' as const]) }));
    }

    const view = useMemo(() => visibleChart(all, options), [all, options]);
    // Worked out on the whole chart, so a filter never changes who counts as central.
    const insight = useMemo(() => analyse(all.nodes, all.links, chart.data?.newContacts), [all, chart.data]);
    const span = useMemo(() => timeSpan(all), [all]);
    const path: Path | 'none' | null = useMemo(
        () => (pathFrom && pathTo ? (shortestPath(view.links, pathFrom, pathTo) ?? 'none') : null),
        [view.links, pathFrom, pathTo],
    );
    const lit = useMemo(
        () => (path && path !== 'none' ? { nodes: new Set(path.nodes), links: new Set(path.links) } : null),
        [path],
    );

    const findings = chart.data
        ? findingsFor(
            { node: all.nodes.find((n) => n.id === pickedNode), link: all.links.find((l) => l.id === pickedLink) },
            { ...chart.data, links: all.links },
            analysis,
        )
        : [];

    const pickNode = (id: string) => {
        if (pathFrom && !pathTo && id !== pathFrom) return setPathTo(id);
        setPickedLink(null);
        setPickedNode(id);
    };
    const pickLink = (id: string) => { setPickedNode(null); setPickedLink(id); };
    const startPath = (id: string | null) => { setPathFrom(id); setPathTo(null); };
    const clear = () => { if (!pathFrom) { setPickedNode(null); setPickedLink(null); } };

    if (chart.isPending) return <p role="status" className="p-6">Loading the link chart...</p>;
    if (chart.error) {
        return (
            <div role="alert" className="space-y-2 p-6">
                <p className="text-destructive">{chart.error.message}</p>
                <button type="button" className="underline" onClick={() => void chart.refetch()}>Try again</button>
            </div>
        );
    }
    const { undrawable } = chart.data;
    const leftOut = undrawable > 0 && (
        <p role="status" className="border-b px-3 py-1 text-xs text-attention">
            {undrawable === 1 ? '1 record is' : `${undrawable} records are`} not drawn because one end was never identified.
        </p>
    );
    if (all.nodes.length === 0) {
        return (
            <>
                {leftOut}
                <p className="p-6 text-muted-foreground">Nothing to draw yet. Add evidence that names people, or import call records or a bank statement.</p>
            </>
        );
    }

    return (
        <div className="flex h-full min-h-[34rem] w-full flex-col lg:flex-row">
            <div className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
                <ChartToolbar
                    nodes={all.nodes}
                    links={all.links}
                    options={options}
                    onChange={setOptions}
                    mode={mode}
                    onMode={setMode}
                    span={span}
                    style={style}
                    onStyle={setStyle}
                    onFind={(id) => { setOptions({ ...options, around: null }); pickNode(id); setCentreOn(id); }}
                />
                {chart.data.truncated && (
                    <p role="status" className="border-b px-3 py-1 text-xs text-attention">
                        Only the newest records are drawn: this case has more than the chart reads at once.
                    </p>
                )}
                {leftOut}
                <div className="relative min-h-[26rem] flex-1 lg:min-h-0">
                    {large ? (
                        <LargeChart view={view} onPickNode={pickNode} />
                    ) : placed?.key === key ? (
                        <ChartCanvas
                            view={view}
                            positions={placed.positions}
                            analysis={insight}
                            style={style}
                            pickedNode={pickedNode}
                            pickedLink={pickedLink}
                            lit={lit}
                            centreOn={centreOn}
                            onPickNode={pickNode}
                            onPickLink={pickLink}
                            onClear={clear}
                        />
                    ) : (
                        <p role="status" className="p-6">Arranging the chart...</p>
                    )}
                    {!large && (
                        <ul aria-label="Key" className="pointer-events-none absolute left-3 top-3 hidden space-y-1 md:block rounded-xl border border-[#2A3A63] bg-[#0F1A35]/85 px-3 py-2 text-[11px] text-[#C9D3EA] backdrop-blur">
                            {style.colourBy === 'kind'
                                ? (Object.keys(NODE_KINDS) as NodeKind[])
                                    .filter((kind) => view.nodes.some((n) => n.kind === kind))
                                    .map((kind) => (
                                        <li key={kind} className="flex items-center gap-2">
                                            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_COLOUR[kind] }} />
                                            {NODE_KINDS[kind]}
                                        </li>
                                    ))
                                : insight.groups.slice(0, 6).map((group) => (
                                    <li key={group.index} className="flex items-center gap-2">
                                        <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: groupColour(group.index) }} />
                                        {all.nodes.find((n) => n.id === group.leader)?.label ?? 'Group'} ({group.members.length})
                                    </li>
                                ))}
                            {style.sizeByInfluence && <li className="border-t border-[#2A3A63] pt-1 text-[#8FA0C4]">Bigger means more central</li>}
                        </ul>
                    )}
                </div>
            </div>

            <aside aria-label="Details" className="w-full overflow-y-auto border-t bg-card lg:w-80 lg:border-t-0 lg:border-l">
                <ChartInspector
                    view={view}
                    evidence={chart.data.evidence}
                    pickedNode={pickedNode}
                    pickedLink={pickedLink}
                    focused={options.around !== null}
                    pathFrom={pathFrom}
                    path={path}
                    onPickNode={pickNode}
                    onPickLink={pickLink}
                    onFocus={(id) => setOptions({ ...options, around: new Set([...(options.around ?? []), id]) })}
                    onShowAll={() => setOptions({ ...options, around: null })}
                    onPathFrom={startPath}
                    onOpenFile={setFile}
                    findings={findings}
                >
                    <ChartInsights
                        nodes={all.nodes}
                        analysis={insight}
                        onFocus={(id) => { pickNode(id); setCentreOn(id); }}
                        onShowGroup={(members) => setOptions({ ...options, around: new Set(members) })}
                    />
                </ChartInspector>
            </aside>

            <FileSheet file={file && { id: file.id, title: file.fileName, uploadedAt: file.uploadedAt }} onClose={() => setFile(null)} />
        </div>
    );
}
