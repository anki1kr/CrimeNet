import type { Finding } from '@/components/graph/explainability-panel';
import type { CaseGraph } from '@/features/graph/api/use-case-graph';
import { rupees } from './model';
import type { CaseChartData, ChartLink, ChartNode } from './types';

export type ChartFinding = Finding & { sources: CaseChartData['evidence'] };

export interface Picked {
    node?: ChartNode;
    link?: ChartLink;
}

/** The kinds of line the server's graph analysis walks between people. */
const TIES = new Set<ChartLink['kind']>(['seen-with', 'association']);

const CENTRALITY = { pagerank: 'PageRank', degree: 'Degree', betweenness: 'Betweenness', eigenvector: 'Eigenvector' };
const OUTLIER = {
    z_score: 'Z-score',
    iqr: '1.5 times the interquartile range',
    both: 'Z-score and interquartile range',
};
const COMPARED = {
    account: 'against the earlier transfers on the same account',
    case: 'against the other transfers on this case',
};
/** The day in India, as YYYY-MM-DD. */
const indiaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });

/** Why the analysis says what it says about the picked box or line, down to the files. */
export function findingsFor({ node, link }: Picked, chart: CaseChartData, graph: CaseGraph): ChartFinding[] {
    const predictions = graph.predictions.status === 'ready' ? graph.predictions.data : [];
    const centrality = graph.centrality.status === 'ready' ? graph.centrality.data : [];
    const communities = graph.communities.status === 'ready' ? graph.communities.data : [];
    const anomalies = graph.anomalies.status === 'ready' ? graph.anomalies.data.transactionAnomalies : [];

    const files = (ids: string[]) => chart.evidence.filter((file) => ids.includes(file.id));
    const nameOf = (id: string) => chart.nodes.find((n) => n.id === id)?.label ?? 'a record not shown';
    const tiesOf = (id: string) => chart.links.filter((l) => TIES.has(l.kind) && (l.source === id || l.target === id));
    const otherEnd = (l: ChartLink, id: string) => (l.source === id ? l.target : l.source);

    const unusual = (rows: typeof anomalies): ChartFinding[] =>
        rows.map(({ data, explanation }) => {
            const money = chart.links.find(
                (l) => l.kind === 'money' && l.source === data.fromAccountId && l.target === data.toAccountId,
            );
            const exact = money?.events.filter(
                (e) => e.amount === data.amount && Date.parse(e.at) === Date.parse(data.occurredAt),
            );
            const ids = exact?.length ? exact.flatMap((e) => e.evidenceId ?? []) : (money?.evidenceIds ?? []);
            return {
                key: `anomaly:${data.transactionId}`,
                heading: `Unusual transfer of ${rupees.format(data.amount)}`,
                method: `${OUTLIER[data.method]}, ${COMPARED[data.comparedWith]}`,
                scores: [
                    ['Date', day.format(new Date(data.occurredAt))],
                    ...(data.zScore === null ? [] : [['Z-score', data.zScore.toFixed(2)] as [string, string]]),
                    ['Outside the interquartile range', data.isIqrOutlier ? 'Yes' : 'No'],
                ],
                explanation,
                sources: files(ids),
                basis: 'this transfer',
            };
        });

    if (link) {
        const fresh = (chart.newContacts ?? [])
            .filter((c) => c.kind === link.kind && [c.source, c.target].every((id) => id === link.source || id === link.target))
            .map((c): ChartFinding => ({
                key: `new-contact:${link.id}`,
                heading: 'First in touch just before the incident',
                method: 'First record between the two, within 7 days before the incident',
                scores: [
                    ['First record', day.format(new Date(c.firstAt))],
                    ['Records up to the incident', String(c.before)],
                ],
                explanation: 'One of them has older records in the files, but none with the other. It is a reason to look, not proof of planning.',
                sources: files(link.evidenceIds),
                basis: 'the records between these two',
            }));
        if (link.kind === 'money') {
            return [...fresh, ...unusual(anomalies.filter(({ data }) => data.fromAccountId === link.source && data.toAccountId === link.target))];
        }
        if (link.kind !== 'predicted') return fresh;
        return predictions
            .filter(({ data }) => data.node1Id === link.source && data.node2Id === link.target)
            .map(({ data, explanation }) => {
                const near = new Set(tiesOf(data.node1Id).map((l) => otherEnd(l, data.node1Id)));
                const shared = [...new Set(tiesOf(data.node2Id).map((l) => otherEnd(l, data.node2Id)))].filter((id) => near.has(id));
                const behind = [...tiesOf(data.node1Id), ...tiesOf(data.node2Id)].filter(
                    (l) => shared.includes(l.source) || shared.includes(l.target),
                );
                return {
                    key: `prediction:${link.id}`,
                    heading: 'Possible link, recorded nowhere',
                    method: 'Shared connections (Jaccard and Adamic-Adar)',
                    scores: [
                        ['Shared connections', String(data.commonNeighbors)],
                        ['Who they share', shared.map(nameOf).join(', ') || 'Not on this chart'],
                        ['Jaccard', data.jaccardScore.toFixed(2)],
                        ['Adamic-Adar', data.adamicAdarScore.toFixed(2)],
                    ],
                    explanation,
                    sources: files(behind.flatMap((l) => l.evidenceIds)),
                    basis: 'the lines to the shared connections',
                };
            });
    }

    if (node?.kind === 'account') {
        const busy = graph.anomalies.status === 'ready' ? (graph.anomalies.data.frequencyAnomalies ?? []) : [];
        const transfers = chart.links
            .filter((l) => l.kind === 'money' && (l.source === node.id || l.target === node.id))
            .flatMap((l) => l.events);
        return [
            ...busy
                .filter(({ data }) => data.accountId === node.id)
                .map(({ data, explanation }): ChartFinding => ({
                    key: `busy-day:${data.day}`,
                    heading: `${data.count} transfers in one day`,
                    method: `${OUTLIER[data.method]}, against the ${data.daysCompared} days before`,
                    scores: [
                        ['Date', day.format(new Date(data.day))],
                        ['Usual transfers a day', data.usualPerDay.toFixed(1)],
                        ...(data.zScore === null ? [] : [['Z-score', data.zScore.toFixed(2)] as [string, string]]),
                    ],
                    explanation,
                    sources: files(
                        transfers.filter((e) => indiaDay.format(new Date(e.at)) === data.day).flatMap((e) => e.evidenceId ?? []),
                    ),
                    basis: 'the transfers of that day',
                })),
            ...unusual(anomalies.filter(({ data }) => data.fromAccountId === node.id || data.toAccountId === node.id)),
        ];
    }
    if (node?.kind !== 'person') return [];

    const sources = files(tiesOf(node.id).flatMap((l) => l.evidenceIds));
    const basis = 'the recorded ties of this person';
    return [
        ...centrality
            .filter(({ data }) => data.personId === node.id)
            .map(({ data, explanation }): ChartFinding => ({
                key: `centrality:${data.algorithm}`,
                heading: 'Influence on this case',
                method: CENTRALITY[data.algorithm],
                scores: [
                    ['Score', data.score.toFixed(3)],
                    ['Direct ties', String(data.degreeScore)],
                    ['Betweenness', data.betweennessScore.toFixed(3)],
                ],
                explanation,
                sources,
                basis,
            })),
        ...communities
            .filter(({ data }) => data.personId === node.id)
            .map(({ data, explanation }): ChartFinding => ({
                key: `community:${data.communityId}`,
                heading: 'Group on this case',
                method: 'Louvain community detection',
                scores: [
                    ['Group number', String(data.communityId)],
                    ['People in it', String(communities.filter((r) => r.data.communityId === data.communityId).length)],
                ],
                explanation,
                sources,
                basis,
            })),
    ];
}
