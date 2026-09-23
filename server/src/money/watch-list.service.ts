import prisma from '../lib/db.js';
import type { AccountWatchExport } from './money.schemas.js';

export async function generateWatchList(
  caseId: string,
  accountIds: string[],
  exporterName: string
): Promise<AccountWatchExport> {
  const accounts = await prisma.bankAccount.findMany({
    where: {
      id: { in: accountIds }
    }
  });

  if (accounts.length === 0) {
    throw new Error('No valid accounts found');
  }

  // Generate CSV
  let csv = 'Account Number,IFSC,Bank Name,Holder Name\n';
  for (const acc of accounts) {
    csv += `${acc.accountNumber},${acc.ifsc},"${acc.bankName || ''}","${acc.holderName || ''}"\n`;
  }

  const letterTemplate = `To,
The Nodal Officer,
[BANK_NAME]

Subject: Request for account freeze and watch-list under Section 91 CrPC / Section 94 BNSS

Dear Sir/Madam,

During the investigation of FIR No. [FIR_NO] (Case ID: ${caseId}), it has come to our notice that the following bank accounts maintained with your institution have been involved in suspicious transactions indicative of cyber crime/fraud.

Account Details:
${accounts.map(a => `- Account: ${a.accountNumber}, IFSC: ${a.ifsc}`).join('\n')}

You are hereby directed to freeze all debits from the aforementioned accounts with immediate effect to prevent the dissipation of proceeds of crime. Please provide the KYC details, account opening forms, and account statements from inception to date.

Yours faithfully,
${exporterName}
[DESIGNATION]
[POLICE_STATION]`.trim();

  return { csv, letterTemplate };
}
