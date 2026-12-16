import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { transactsInCase } from './case-accounts.js';
import type { AccountWatchExport } from './money.schemas.js';
import { dropDecoys } from '../dlp/tripwire-scope.js';

/** A quoted CSV cell that a spreadsheet will not run as a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * The CSV and draft freeze letter state that the accounts took part in this case, so every
 * account asked for must appear in one of the case's transactions.
 */
export async function generateWatchList(
  caseId: string,
  accountIds: string[],
  exporterName: string
): Promise<AccountWatchExport> {
  const wanted = [...new Set(accountIds)];
  const accounts = await prisma.bankAccount.findMany({
    where: { id: { in: wanted }, ...transactsInCase(caseId) }
  });

  if (accounts.length !== wanted.length) {
    throw AppError.notFound(404, 'One or more accounts are not part of this case');
  }

  // A freeze letter must never name a decoy account.
  const real = await dropDecoys('BANK_ACCOUNT', accounts, (acc) => acc.id);

  // Generate CSV
  let csv = 'Account Number,IFSC,Bank Name,Holder Name\n';
  for (const acc of real) {
    csv += [acc.accountNumber, acc.ifsc, acc.bankName, acc.holderName ?? ''].map(csvCell).join(',') + '\n';
  }

  const letterTemplate = `To,
The Nodal Officer,
[BANK_NAME]

Subject: Request for account freeze and watch-list under Section 91 CrPC / Section 94 BNSS

Dear Sir/Madam,

During the investigation of FIR No. [FIR_NO] (Case ID: ${caseId}), it has come to our notice that the following bank accounts maintained with your institution have been involved in suspicious transactions indicative of cyber crime/fraud.

Account Details:
${real.map(a => `- Account: ${a.accountNumber}, IFSC: ${a.ifsc}`).join('\n')}

You are hereby directed to freeze all debits from the aforementioned accounts with immediate effect to prevent the dissipation of proceeds of crime. Please provide the KYC details, account opening forms, and account statements from inception to date.

Yours faithfully,
${exporterName}
[DESIGNATION]
[POLICE_STATION]`.trim();

  return { csv, letterTemplate };
}
