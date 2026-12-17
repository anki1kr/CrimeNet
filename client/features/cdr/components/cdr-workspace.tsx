'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CasePicker } from '@/features/cases/components/case-picker';
import { PhoneCall, Smartphone } from 'lucide-react';
import { PageFrame } from '@/components/app-shell/page-frame';
import { CaseBar, PickCaseHint } from '@/components/app-shell/pick-case-hint';
import { useCaseNumbers, type NumberRow } from '../api/use-cdr';
import { BusyHours, Common, Contacts, Swaps } from './analysis-tables';

function NumberSelect({ label, value, numbers, onChange }: {
  label: string;
  value: string;
  numbers: NumberRow[];
  onChange: (number: string) => void;
}) {
  return (
    <NativeSelect aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <NativeSelectOption value="">{label}...</NativeSelectOption>
      {numbers.map((row) => (
        <NativeSelectOption key={row.number} value={row.number}>
          {row.number} ({row.callCount} calls)
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

function Analyses({ caseId }: { caseId: string }) {
  const numbers = useCaseNumbers(caseId);
  const [target, setTarget] = useState('');
  const [second, setSecond] = useState('');

  if (numbers.error) return <p role="alert" className="text-destructive">{numbers.error.message}</p>;
  if (!numbers.data) return <p role="status">Reading the call records...</p>;
  if (numbers.data.rows.length === 0) {
    return (
      <p className="text-muted-foreground">
        This case has no call records yet. Import a CDR file from the{' '}
        <Link href={`/cases/${caseId}`} className="underline">case evidence</Link>.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <NumberSelect label="Choose a number" value={target} numbers={numbers.data.rows} onChange={setTarget} />
      {!target ? (
        <p className="text-muted-foreground">Choose a number to analyse its calls.</p>
      ) : (
        <Tabs defaultValue="contacts">
          <TabsList>
            <TabsTrigger value="contacts">Who it calls</TabsTrigger>
            <TabsTrigger value="hours">Busy hours</TabsTrigger>
            <TabsTrigger value="swaps">Handset and SIM</TabsTrigger>
            <TabsTrigger value="common">Common contacts</TabsTrigger>
          </TabsList>
          <TabsContent value="contacts"><Contacts caseId={caseId} target={target} /></TabsContent>
          <TabsContent value="hours"><BusyHours caseId={caseId} target={target} /></TabsContent>
          <TabsContent value="swaps"><Swaps caseId={caseId} target={target} /></TabsContent>
          <TabsContent value="common" className="space-y-3">
            <NumberSelect label="Compare with" value={second}
              numbers={numbers.data.rows.filter((row) => row.number !== target)} onChange={setSecond} />
            <Common caseId={caseId} targets={second && second !== target ? [target, second] : [target]} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

export function CdrWorkspace() {
  const t = useTranslations('CDR');
  const [caseId, setCaseId] = useState('');

  return (
    <PageFrame title={t('title')} description="Who called whom, when, and from which handset, one case at a time." icon={PhoneCall}>
      <CaseBar>
        <CasePicker value={caseId} onChange={setCaseId} />
      </CaseBar>
      {caseId ? (
        <Analyses key={caseId} caseId={caseId} />
      ) : (
        <PickCaseHint icon={Smartphone} title="Read a case's phone records" steps={['Choose a case', 'Pick a number', 'See who it calls, when, and on which handset']} />
      )}
    </PageFrame>
  );
}
