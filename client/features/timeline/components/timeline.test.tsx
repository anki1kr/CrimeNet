// @ts-nocheck
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UnifiedTimeline } from './unified-timeline';
import { TimelineSwimlanes } from './timeline-swimlanes';
import { TimelineEventCard } from './timeline-event-card';
import { TimelineGapMarker, detectTimelineGaps, formatGapDuration } from './timeline-gap-marker';
import { TimelineExport } from './timeline-export';
import { TimelineEvent } from '../types';

const testEvents: TimelineEvent[] = [
  {
    id: 'ev-1',
    caseId: 'CASE-001',
    type: 'call',
    title: 'Intercepted Call: Suspect to Handler',
    timestamp: '2026-09-20T10:00:00Z',
    endTimestamp: '2026-09-20T10:04:12Z',
    summary: 'Voice call intercepted on IMSI 40445...',
    reliability: 'A',
    severity: 'critical',
    details: { duration: '252s', caller: '+919876543210', tower: 'DEL-NORTH-04' },
    provenance: {
      sourceType: 'Telecom CDR Intercept',
      fileName: 'cdr_del_circle_sep20.csv',
      sha256Hash: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
      verified: true,
      ledgerTxId: '0x987654321fedcba',
      confidenceScore: 0.99
    },
    entities: [{ id: 'p-1', name: 'Vikram Malhotra', role: 'Suspect' }],
    location: { lat: 28.7041, lng: 77.1025, address: 'Rohini Sector 14, Delhi' }
  },
  {
    id: 'ev-2',
    caseId: 'CASE-001',
    type: 'transaction',
    title: 'High-Value Hawala Wire Transfer',
    timestamp: '2026-09-21T14:30:00Z',
    summary: 'Transfer of ₹15,00,000 INR flagged by FIU',
    reliability: 'B',
    severity: 'high',
    details: { amount: '₹15,00,000', account: 'HDFC-8891' },
    provenance: {
      sourceType: 'Banking FIU Feed',
      sha256Hash: 'f0e1d2c3b4a567890123456789abcdef0123456789abcdef0123456789abcdef0',
      verified: true
    }
  },
  {
    id: 'ev-3',
    caseId: 'CASE-001',
    type: 'decision',
    title: 'Judicial Search Warrant Issued',
    timestamp: '2026-09-23T09:00:00Z',
    summary: 'CMM Court granted search order',
    reliability: 'A',
    severity: 'medium'
  }
];

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 }
    }
  });
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
}

describe('Case Timeline Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('UnifiedTimeline', () => {
    it('renders empty state when no events are provided', () => {
      renderWithClient(<UnifiedTimeline events={[]} />);
      expect(screen.getByText(/Nothing on the timeline yet/i)).toBeInTheDocument();
    });

    it('renders multi-source timeline with provided events', () => {
      renderWithClient(<UnifiedTimeline events={testEvents} caseId="CASE-001" />);
      expect(screen.getByRole('heading', { name: 'Timeline' })).toBeInTheDocument();
      expect(screen.getByText(/3 of 3 events/i)).toBeInTheDocument();
      // The database id of the case is not something an officer reads.
      expect(screen.queryByText(/CASE-001/)).not.toBeInTheDocument();
    });

    it('switches zoom levels between day, hour, and minute', () => {
      renderWithClient(<UnifiedTimeline events={testEvents} />);
      const hourBtn = screen.getByRole('button', { name: /^hour$/i });
      fireEvent.click(hourBtn);
      expect(hourBtn).toHaveAttribute('aria-pressed', 'true');

      const minBtn = screen.getByRole('button', { name: /^minute$/i });
      fireEvent.click(minBtn);
      expect(minBtn).toHaveAttribute('aria-pressed', 'true');
      expect(hourBtn).toHaveAttribute('aria-pressed', 'false');
    });

    it('dispatches custom event on brush-to-filter', () => {
      const onBrush = vi.fn();
      const eventSpy = vi.fn();
      window.addEventListener('crimenet:timeline-brush', eventSpy);

      renderWithClient(
        <UnifiedTimeline events={testEvents} onBrushRangeChange={onBrush} caseId="CASE-001" />
      );

      // Click 24h preset button
      const preset24h = screen.getByRole('button', { name: /24h/i });
      fireEvent.click(preset24h);

      expect(onBrush).toHaveBeenCalled();
      expect(eventSpy).toHaveBeenCalled();

      window.removeEventListener('crimenet:timeline-brush', eventSpy);
    });

    it('filters events via search query', () => {
      renderWithClient(<UnifiedTimeline events={testEvents} />);
      const searchInput = screen.getByPlaceholderText(/search events/i);
      fireEvent.change(searchInput, { target: { value: 'Hawala' } });
      expect(screen.getByText(/1 of 3 events/i)).toBeInTheDocument();
    });
  });

  describe('TimelineSwimlanes', () => {
    it('renders event swimlanes with type headers', () => {
      const from = new Date('2026-09-19T00:00:00Z');
      const to = new Date('2026-09-24T00:00:00Z');
      const onSelect = vi.fn();

      render(
        <TimelineSwimlanes
          events={testEvents}
          activeRange={[from, to]}
          onSelectEvent={onSelect}
        />
      );

      expect(screen.getByText('Calls')).toBeInTheDocument();
      expect(screen.getByText('Transactions')).toBeInTheDocument();
      expect(screen.getByText('Decisions')).toBeInTheDocument();
    });
  });

  describe('TimelineEventCard', () => {
    it('renders event details and cryptographic provenance', () => {
      const event = testEvents[0];
      render(<TimelineEventCard event={event} />);

      expect(screen.getByText(event.title)).toBeInTheDocument();
      expect(screen.getByText(/Chain of Custody & Provenance/i)).toBeInTheDocument();
      expect(screen.getByText(/Ledger Verified/i)).toBeInTheDocument();
      expect(screen.getByText(/Telecom CDR Intercept/i)).toBeInTheDocument();
      expect(screen.getByText(/Vikram Malhotra/i)).toBeInTheDocument();
    });

    it('dispatches map-locate event when clicking Locate button', () => {
      const event = testEvents[0];
      const locateSpy = vi.fn();
      window.addEventListener('crimenet:map-locate', locateSpy);

      render(<TimelineEventCard event={event} />);
      const locateBtn = screen.getByRole('button', { name: /Locate Map/i });
      fireEvent.click(locateBtn);

      expect(locateSpy).toHaveBeenCalled();
      window.removeEventListener('crimenet:map-locate', locateSpy);
    });
  });

  describe('TimelineGapMarker', () => {
    it('detects timeline gaps exceeding threshold', () => {
      // Event 1 is Sep 20, Event 2 is Sep 21 (>24h difference)
      const detected = detectTimelineGaps(testEvents, 12);
      expect(detected.length).toBeGreaterThan(0);
      expect(detected[0].severity).toBe('critical');
      expect(detected[0].durationMs).toBeGreaterThan(12 * 3600 * 1000);
    });

    it('formats gap duration correctly', () => {
      const ms = 2 * 86400000 + 5 * 3600000 + 30 * 60000;
      expect(formatGapDuration(ms)).toBe('2d 5h 30m');
    });

    it('renders gap marker card', () => {
      const gaps = detectTimelineGaps(testEvents, 12);
      expect(gaps.length).toBeGreaterThan(0);
      render(<TimelineGapMarker gap={gaps[0]} variant="card" />);
      expect(screen.getByText(/Gap Start/i)).toBeInTheDocument();
      expect(screen.getByText(/Gap End/i)).toBeInTheDocument();
    });
  });

  describe('TimelineExport', () => {
    const answer = (result: unknown) => vi.spyOn(apiClient, 'POST').mockResolvedValue(result as never);

    it('offers the download only after the server says the package is complete', async () => {
      answer({ data: { success: true, data: { id: 'exp-1', status: 'COMPLETED' } } });
      renderWithClient(<TimelineExport caseId="CASE-001" />);
      fireEvent.click(screen.getByRole('button', { name: /Export signed case package/i }));
      const link = await screen.findByRole('link', { name: /Download package/i });
      expect(link).toHaveAttribute('href', '/api/cases/CASE-001/export/exp-1/download');
    });

    it.each([
      ['refused', { error: { message: 'Object store unavailable' } }],
      ['left unfinished', { data: { success: true, data: { id: 'exp-1', status: 'PENDING' } } }],
    ])('never reports success when the export is %s', async (_name, result) => {
      answer(result);
      renderWithClient(<TimelineExport caseId="CASE-001" />);
      fireEvent.click(screen.getByRole('button', { name: /Export signed case package/i }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Download package/i })).not.toBeInTheDocument();
    });
  });
});
