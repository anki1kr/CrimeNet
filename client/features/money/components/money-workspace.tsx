'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { IndianRupee, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CasePicker } from '@/features/cases/components/case-picker';
import { PageFrame } from '@/components/app-shell/page-frame';
import { CaseBar, PickCaseHint } from '@/components/app-shell/pick-case-hint';
import { useMoneyMap } from '../api/use-money';
import { AccountDetail } from './account-detail';
import { handlesOf, UpiGraph } from './upi-graph';

function Accounts({ caseId }: { caseId: string }) {
  const map = useMoneyMap(caseId);
  const [chosen, setChosen] = useState('');

  if (map.error) return <p role="alert" className="text-destructive">{map.error.message}</p>;
  if (!map.data) return <p role="status">Reading the transfers...</p>;

  const accounts = map.data.nodes.filter((node) => node.type === 'ACCOUNT');
  if (accounts.length === 0) {
    return (
      <p className="text-muted-foreground">
        This case has no bank transfers yet. Import a bank statement from the{' '}
        <Link href={`/cases/${caseId}`} className="underline">case evidence</Link>.
      </p>
    );
  }
  const names = new Map(accounts.map((account) => [account.id, account.label]));
  const nameOf = (id: string) => names.get(id) ?? 'unknown account';
  const handles = handlesOf(map.data);

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2" aria-label="Accounts in this case">
        {accounts.map((account) => (
          <li key={account.id}>
            <Button variant={chosen === account.id ? 'default' : 'outline'} size="sm" aria-pressed={chosen === account.id}
              onClick={() => setChosen(account.id)}>
              {account.label}
              {account.isCashOutPoint ? ' · passes money on' : ''}
            </Button>
          </li>
        ))}
      </ul>
      {chosen ? (
        <AccountDetail
          key={chosen}
          caseId={caseId}
          accountId={chosen}
          nameOf={nameOf}
          handles={(handles.get(chosen) ?? []).map((handle) => handle.label)}
        />
      ) : (
        <p className="text-muted-foreground">Choose an account to follow its money.</p>
      )}
      <UpiGraph map={map.data} chosen={chosen} onChoose={setChosen} />
    </div>
  );
}

export function MoneyWorkspace() {
  const t = useTranslations('Money');
  const [caseId, setCaseId] = useState('');

  return (
    <PageFrame title={t('title')} description="Follow transfers between the accounts of one case." icon={IndianRupee}>
      <CaseBar>
        <CasePicker value={caseId} onChange={setCaseId} />
      </CaseBar>
      {caseId ? (
        <Accounts key={caseId} caseId={caseId} />
      ) : (
        <PickCaseHint icon={Landmark} title="See where a case's money went" steps={['Choose a case', 'Pick an account', 'Follow the transfers in and out']} />
      )}
    </PageFrame>
  );
}
