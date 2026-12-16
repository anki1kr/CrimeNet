import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import KnowledgeGraphStudio from '@/app/(protected)/cases/[caseId]/graph/page';

const GET = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ apiClient: { GET } }));
// The real engine needs WebGL.
vi.mock('@/features/graph/components/engine/graph-engine', () => ({
  GraphEngine: ({ nodes, edges, showInspector }: any) => (
    <div data-testid="engine" data-inspector={String(showInspector)}>
      {nodes.length} nodes, {edges.length} links
    </div>
  ),
}));

const ok = (data: unknown, status = 200) => ({ data: { success: true, data }, response: { status } });
const fail = { error: { message: 'Internal server error' }, response: { status: 500 } };

const empty: Record<string, unknown> = {
  edges: ok({ edges: [], nextCursor: {} }),
  centrality: ok([]),
  communities: ok([]),
  'link-predictions': ok([]),
  anomalies: ok({ transactionAnomalies: [] }),
};
const answer = (overrides: Record<string, unknown> = {}) =>
  GET.mockImplementation(async (path: string) => {
    const name = path.split('/').pop()!;
    return overrides[name] ?? empty[name];
  });

/** A settled promise, so `use(params)` reads it without suspending. */
const params = Object.assign(Promise.resolve({ caseId: 'case-7' }), {
  status: 'fulfilled',
  value: { caseId: 'case-7' },
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <KnowledgeGraphStudio params={params} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  GET.mockReset();
});
afterEach(cleanup);

describe('Link chart page', () => {
  it('asks for the case in the address, never "undefined"', async () => {
    answer();
    show();
    expect(await screen.findByText('No links are recorded for this case yet.')).toBeInTheDocument();
    expect(GET).toHaveBeenCalledTimes(5);
    for (const [, options] of GET.mock.calls) expect(options.params.path).toEqual({ caseId: 'case-7' });
  });

  it('draws one filter panel and one inspector', async () => {
    answer({ edges: ok({ edges: [{ id: 'e1', source: 'a', target: 'b', type: 'CALL', score: 1, reliability: 'HIGH' }] }) });
    show();
    expect(await screen.findByText('2 nodes, 1 links')).toBeInTheDocument();
    expect(screen.getByTestId('engine')).toHaveAttribute('data-inspector', 'false');
    expect(screen.getAllByTestId('graph-filters-panel')).toHaveLength(1);
    expect(screen.queryByPlaceholderText(/Search entities/)).not.toBeInTheDocument();
  });

  it('never presents a failed load as a case without links', async () => {
    GET.mockResolvedValue(fail);
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the link chart.');
    expect(screen.queryByText(/No links are recorded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/none found/)).not.toBeInTheDocument();
  });

  it('says when the chart is incomplete or still being computed', async () => {
    answer({
      edges: ok({ edges: [{ id: 'e1', source: 'a', target: null, type: 'TRANSACTION', score: 1, reliability: 'LOW' }] }),
      centrality: ok({ status: 'computing' }, 202),
      communities: fail,
    });
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Communities: Internal server error');
    expect(screen.getByText(/Still being computed: Influence scores/)).toBeInTheDocument();
    expect(screen.getByText(/1 record is not drawn/)).toBeInTheDocument();
    expect(screen.queryByText(/No links are recorded/)).not.toBeInTheDocument();
  });
});
