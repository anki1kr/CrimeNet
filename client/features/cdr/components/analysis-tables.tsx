'use client';

import type { ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useBusyHours, useCommonNumbers, useSwaps, useTopContacts, type HourCell, type Page,
} from '../api/use-cdr';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

interface Answer<Row> {
  data?: Page<Row>;
  isPending: boolean;
  error: Error | null;
}

/** Loading, refusal and "nothing found" look different from a result. */
function Result<Row>({ answer, empty, children }: {
  answer: Answer<Row>;
  empty: string;
  children: (rows: Row[]) => ReactNode;
}) {
  if (answer.error) return <p role="alert" className="text-destructive">{answer.error.message}</p>;
  if (answer.isPending || !answer.data) return <p role="status">Working...</p>;
  if (answer.data.rows.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-2 overflow-x-auto">
      {answer.data.truncated && <p className="text-xs text-muted-foreground">{answer.data.message}</p>}
      {children(answer.data.rows)}
    </div>
  );
}

function Grid({ head, rows }: { head: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>{head.map((title) => <TableHead key={title}>{title}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            {row.cells.map((cell, index) => <TableCell key={head[index]}>{cell}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Contacts({ caseId, target }: { caseId: string; target: string }) {
  return (
    <Result answer={useTopContacts(caseId, target)} empty="No calls found for this number.">
      {(rows) => (
        <Grid
          head={['Number', 'Calls', 'Talk time (s)', 'At night', 'First', 'Last']}
          rows={rows.map((r) => ({
            key: r.counterparty,
            cells: [r.counterparty, r.callCount, r.totalDurationS, `${Math.round(r.nightCallRatio * 100)}%`,
              when(r.firstCall), when(r.lastCall)],
          }))}
        />
      )}
    </Result>
  );
}

function HourGrid({ cells }: { cells: HourCell[] }) {
  const count = new Map(cells.map((c) => [`${c.weekday}-${c.hour}`, c.count]));
  const most = Math.max(...cells.map((c) => c.count));
  return (
    <table className="border-separate border-spacing-0.5 text-xs">
      <caption className="pb-2 text-left text-muted-foreground">
        Calls made by this number, by day and hour (Indian time). Darker means more.
      </caption>
      <thead>
        <tr>
          <th scope="col" className="sr-only">Day</th>
          {Array.from({ length: 24 }, (_, hour) => <th key={hour} scope="col" className="w-6 font-normal">{hour}</th>)}
        </tr>
      </thead>
      <tbody>
        {DAYS.map((day, weekday) => (
          <tr key={day}>
            <th scope="row" className="pr-2 text-right font-normal">{day}</th>
            {Array.from({ length: 24 }, (_, hour) => {
              const calls = count.get(`${weekday}-${hour}`) ?? 0;
              return (
                <td key={hour} title={`${day} ${hour}:00, ${calls} calls`} className="h-6 w-6 rounded-sm border text-center"
                  style={calls ? { background: `color-mix(in srgb, var(--color-primary) ${25 + (75 * calls) / most}%, transparent)` } : undefined}>
                  {calls || ''}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BusyHours({ caseId, target }: { caseId: string; target: string }) {
  return (
    <Result answer={useBusyHours(caseId, target)} empty="This number made no calls in the records.">
      {(rows) => <HourGrid cells={rows} />}
    </Result>
  );
}

export function Swaps({ caseId, target }: { caseId: string; target: string }) {
  return (
    <Result answer={useSwaps(caseId, target)} empty="No change of handset or SIM in the records.">
      {(rows) => (
        <Grid
          head={['Change', 'IMEI', 'IMSI', 'First seen', 'Last seen']}
          rows={rows.map((r, index) => ({
            key: `${r.swapType}-${index}`,
            cells: [r.swapType === 'SIM_SWAP' ? 'SIM changed' : 'Handset changed', r.imei ?? 'Not recorded',
              r.imsi ?? 'Not recorded', when(r.firstSeen), when(r.lastSeen)],
          }))}
        />
      )}
    </Result>
  );
}

export function Common({ caseId, targets }: { caseId: string; targets: string[] }) {
  const answer = useCommonNumbers(caseId, targets);
  if (targets.length < 2) return <p className="text-muted-foreground">Choose a second number to compare with.</p>;
  return (
    <Result answer={answer} empty="These numbers have no contact in common.">
      {(rows) => (
        <Grid
          head={['Number', 'Of the chosen', 'Calls', 'First', 'Last']}
          rows={rows.map((r) => ({
            key: r.number,
            cells: [r.number, `${r.targetCount} of ${targets.length}`, r.totalCalls, when(r.firstContact), when(r.lastContact)],
          }))}
        />
      )}
    </Result>
  );
}
