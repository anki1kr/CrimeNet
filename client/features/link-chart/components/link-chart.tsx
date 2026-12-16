'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useCaseGraph } from '@/features/graph/api/use-case-graph';
import { GraphAnalytics } from '@/features/graph/components/analytics/graph-analytics';
import { FileSheet } from '@/features/evidence/components/detail/file-sheet';
import { useChart } from '../api/use-chart';
import { findingsFor } from '../findings';
import { layout, type LayoutMode, type Positions } from '../layout';
import { EVERYTHING, shortestPath, timeSpan, visibleChart, type Path, type ViewOptions } from '../model';
import type { CaseChartData, ChartLink } from '../types';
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
    const [placed, setPlaced] = useState<{ key: string; positions: Positions } | null>(null);
    const [pickedNode, setPickedNode] = useState<string | null>(null);
    const [pickedLink, setPickedLink] = useState<string | null>(null);
    const [pathFrom, setPathFrom] = useState<string | null>(null);
    const [pathTo, setPathTo] = useState<string | null>(null);
    const [centreOn, setCentreOn] = useState<string | null>(null);
    const [file, setFile] = useState<CaseChartData['evidence'][number] | null>(null);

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

    const view = useMemo(() => visibleChart(all, options), [all, options]);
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
                    onFind={(id) => { setOptions({ ...options, around: null }); pickNode(id); setCentreOn(id); }}
                />
                {chart.data.truncated && (
                    <p role="status" className="border-b px-3 py-1 text-xs text-attention">
                        Only the newest records are drawn: this case has more than the chart reads at once.
                    </p>
                )}
                {leftOut}
                <div className="relative min-h-0 flex-1">
                    {large ? (
                        <LargeChart view={view} onPickNode={pickNode} />
                    ) : placed?.key === key ? (
                        <ChartCanvas
                            view={view}
                            positions={placed.positions}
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
                    <GraphAnalytics graph={analysis} />
                </ChartInspector>
            </aside>

            <FileSheet file={file && { id: file.id, title: file.fileName, uploadedAt: file.uploadedAt }} onClose={() => setFile(null)} />
        </div>
    );
}
