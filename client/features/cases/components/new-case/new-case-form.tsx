'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useSession } from '@/features/auth/lib/auth-client';
import { AppError } from '@/lib/api/error';
import { usePermissions } from '@/lib/hooks/use-can';
import { type OffenceOption, useStationOptions } from '../../api/case-lookups';
import { type NewCase, useCreateCase } from '../../hooks/use-cases';
import { currentISTYear, istToIso } from '../../lib/new-case';
import { ErrorState, LoadingState, Note } from '../states';
import { OffencePicker } from './offence-picker';

const selectClass = 'h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm disabled:opacity-60';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function NewCaseForm() {
  const router = useRouter();
  const session = useSession();
  const permissions = usePermissions();
  const stations = useStationOptions();
  const createCase = useCreateCase();

  const [firNumber, setFirNumber] = useState('');
  const [firYear, setFirYear] = useState(() => currentISTYear());
  const [stationId, setStationId] = useState('');
  const [offenseType, setOffenseType] = useState('');
  const [sections, setSections] = useState<OffenceOption[]>([]);
  const [classification, setClassification] = useState<NewCase['classification']>('ROUTINE');
  const [occurredAt, setOccurredAt] = useState('');
  const [registeredAt, setRegisteredAt] = useState('');
  const [narrative, setNarrative] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  if (session.isPending || permissions.isPending) return <LoadingState label="Checking your access..." />;
  if (permissions.isError) {
    return <ErrorState title="Your access could not be checked" onRetry={() => void permissions.refetch()} />;
  }
  const mayCreate =
    Array.isArray(permissions.data) &&
    permissions.data.some((p: { resource: string; action: string }) => p.resource === 'case' && p.action === 'create');
  if (!mayCreate) return <Note>Your role cannot register cases.</Note>;

  const user = session.data?.user as { role?: string; policeStationId?: string | null } | undefined;
  const ownStation = user?.policeStationId ?? '';
  // The server applies the same rule; this only keeps the form from offering a refused choice.
  const bound = user?.role === 'INSPECTOR' || (user?.role === 'SUPERVISOR' && ownStation !== '');
  if (bound && !ownStation) {
    return <Note>Your account has no police station, so a case cannot be registered. Ask an administrator.</Note>;
  }
  const chosenStation = bound ? ownStation : stationId;
  const ownStationName = stations.data?.find((s) => s.id === ownStation)?.name;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    createCase.reset();
    const occurred = istToIso(occurredAt);
    const registered = istToIso(registeredAt);
    const year = Number(firYear);
    let issue: string | null = null;
    if (!firNumber.trim() || !offenseType.trim() || !narrative.trim() || !chosenStation) {
      issue = 'Fill in the FIR number, police station, offence type and narrative.';
    } else if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      issue = 'Enter a four-digit FIR year.';
    } else if (!occurred || !registered) {
      issue = 'Enter when the offence occurred and when the FIR was registered.';
    } else if (occurred > registered) {
      issue = 'The offence cannot occur after the FIR was registered.';
    }
    setProblem(issue);
    if (issue || !occurred || !registered) return;

    createCase.mutate(
      {
        firNumber: firNumber.trim(),
        firYear: year,
        policeStationId: chosenStation,
        offenseType: offenseType.trim(),
        narrative: narrative.trim(),
        occurredAt: occurred,
        registeredAt: registered,
        classification,
        offenceSectionIds: sections.map((s) => s.id),
      },
      { onSuccess: (created) => router.push(`/cases/${created.id}`) },
    );
  };

  const failure =
    createCase.error instanceof AppError && createCase.error.status === 409
      ? 'A case with this FIR number and year already exists at this police station.'
      : createCase.error?.message;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="FIR number">
          <Input value={firNumber} onChange={(e) => setFirNumber(e.target.value)} />
        </Field>
        <Field label="FIR year">
          <Input type="number" value={firYear} onChange={(e) => setFirYear(e.target.value)} />
        </Field>
        <Field label="Police station">
          {bound ? (
            <Input value={ownStationName ?? `Your station (${ownStation})`} readOnly />
          ) : (
            <select className={selectClass} value={stationId} disabled={!stations.data} onChange={(e) => setStationId(e.target.value)}>
              <option value="">{stations.isPending ? 'Loading stations...' : 'Choose a station'}</option>
              {stations.data?.map((s) => (
                <option key={s.id} value={s.id}>{s.district ? `${s.name}, ${s.district}` : s.name}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Classification">
          <select className={selectClass} value={classification} onChange={(e) => setClassification(e.target.value as NewCase['classification'])}>
            <option value="ROUTINE">Routine</option>
            <option value="SENSITIVE">Sensitive</option>
            <option value="RESTRICTED">Restricted</option>
          </select>
        </Field>
        <Field label="Occurred at (IST)">
          <Input type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} />
        </Field>
        <Field label="Registered at (IST)">
          <Input type="datetime-local" value={registeredAt} onChange={(e) => setRegisteredAt(e.target.value)} />
        </Field>
      </div>
      {!bound && stations.isError && (
        <p role="alert" className="text-sm text-destructive">
          {stations.error.message}{' '}
          <button type="button" className="underline" onClick={() => void stations.refetch()}>Try again</button>
        </p>
      )}
      {!bound && stations.data?.length === 0 && <Note>No police station is set up yet. An administrator has to add one.</Note>}
      <Field label="Offence type">
        <Input value={offenseType} onChange={(e) => setOffenseType(e.target.value)} />
      </Field>
      <OffencePicker selected={sections} onChange={setSections} />
      <Field label="Narrative">
        <Textarea rows={6} value={narrative} onChange={(e) => setNarrative(e.target.value)} />
      </Field>

      {(problem || failure) && (
        <p role="alert" className="text-sm text-destructive">{problem ?? failure}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={createCase.isPending || createCase.isSuccess}>
          {createCase.isPending ? 'Saving...' : 'Register case'}
        </Button>
        <Link href="/cases" className="inline-flex items-center px-3 text-sm underline">Cancel</Link>
      </div>
    </form>
  );
}
