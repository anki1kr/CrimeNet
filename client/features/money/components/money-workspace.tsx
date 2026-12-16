'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { CasePicker } from '@/features/cases/components/case-picker';
import { useMoneyMap } from '../api/use-money';
import { AccountDetail } from './account-detail';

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
        <AccountDetail key={chosen} caseId={caseId} accountId={chosen} nameOf={nameOf} />
      ) : (
        <p className="text-muted-foreground">Choose an account to follow its money.</p>
      )}
    </div>
  );
}

export function MoneyWorkspace() {
  const t = useTranslations('Money');
  const [caseId, setCaseId] = useState('');

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <CasePicker value={caseId} onChange={setCaseId} />
      {caseId ? <Accounts key={caseId} caseId={caseId} /> : null}
    </div>
  );
}
