import { parseStructuredCsv } from '../parsers/index.js';
import prisma from '../lib/db.js';
import { syncTransactionEdge } from '../graph/writer/transaction.writer.js';
import { calculateSourceReliability } from '../security/source-reliability.service.js';
import { SourceReliabilityTier } from '../generated/prisma/client.js';
import { resolveExtractedPersons } from './entity-resolution.service.js';

export interface TransactionColumnMapping {
  transactionIdColumn: string;
  timestampColumn: string;
  senderNameColumn: string;
  senderAccountColumn: string;
  senderIfscColumn: string;
  receiverNameColumn: string;
  receiverAccountColumn: string;
  receiverIfscColumn: string;
  amountColumn: string;
  channelColumn: string;
  utrRefColumn: string;
  narrationColumn: string;
}

export const DEFAULT_TRANSACTION_MAPPING: TransactionColumnMapping = {
  transactionIdColumn: 'Transaction_ID',
  timestampColumn: 'Timestamp',
  senderNameColumn: 'Sender_Name',
  senderAccountColumn: 'Sender_Account',
  senderIfscColumn: 'Sender_IFSC',
  receiverNameColumn: 'Receiver_Name',
  receiverAccountColumn: 'Receiver_Account',
  receiverIfscColumn: 'Receiver_IFSC',
  amountColumn: 'Amount',
  channelColumn: 'Channel',
  utrRefColumn: 'UTR_Ref',
  narrationColumn: 'Narration'
};

export interface TransactionImportSummary {
  accountsCreated: number;
  personsResolvedOrCreated: number;
  transactionsCreated: number;
  rowsSkipped: { rowNumber: number; reason: string }[];
}

export async function importTransactionFile(
  buffer: Buffer,
  caseId: string,
  evidenceFileId: string,
  mapping: TransactionColumnMapping = DEFAULT_TRANSACTION_MAPPING,
  options?: { dryRun?: boolean }
): Promise<TransactionImportSummary> {
  const rows = await parseStructuredCsv(buffer);
  const summary: TransactionImportSummary = {
    accountsCreated: 0,
    personsResolvedOrCreated: 0,
    transactionsCreated: 0,
    rowsSkipped: []
  };

  const accountMap = new Map<string, string>(); // 'accountNum-ifsc' -> account.id
  
  // We collect all unique names mentioned to resolve them first
  const nameSet = new Set<string>();
  for (const row of rows) {
    const sender = row[mapping.senderNameColumn];
    const receiver = row[mapping.receiverNameColumn];
    if (sender) nameSet.add(sender.trim());
    if (receiver) nameSet.add(receiver.trim());
  }

  // Resolve all persons in one batch
  const allNames = Array.from(nameSet).filter(Boolean);
  const resolvedPersons = await resolveExtractedPersons(allNames, caseId, evidenceFileId);
  const personNameMap = new Map<string, any>(); // normalizedName -> Person
  for (const p of resolvedPersons) {
    if (p.fullName) {
      personNameMap.set(p.fullName.trim().toLowerCase(), p);
    }
  }

  summary.personsResolvedOrCreated = resolvedPersons.length;

  await prisma.$transaction(async (tx) => {
    let rowNumber = 1; // 1-based, considering header is row 0

    const processAccount = async (accountNumber: string, ifsc: string, bankName: string, personName: string) => {
      const key = `${accountNumber}-${ifsc}`;
      let accountId = accountMap.get(key);
      
      if (!accountId) {
        let account = await tx.bankAccount.findUnique({
          where: {
            accountNumber_ifsc: {
              accountNumber,
              ifsc
            }
          }
        });

        if (!account) {
          account = await tx.bankAccount.create({
            data: {
              accountNumber,
              ifsc,
              bankName: bankName || 'UNKNOWN BANK'
            }
          });
          summary.accountsCreated++;
        }
        accountId = account.id;
        accountMap.set(key, accountId);
      }

      // Find the resolved person
      const normName = personName.trim().toLowerCase();
      const person = personNameMap.get(normName);
      
      if (person) {
        // Create Ownership edge if not already exists
        const existingClaim = await tx.ownership.findFirst({
          where: {
            personId: person.id,
            bankAccountId: accountId
          }
        });

        if (!existingClaim) {
          await tx.ownership.create({
            data: {
              personId: person.id,
              assetType: 'BANK_ACCOUNT',
              bankAccountId: accountId,
              sourceEvidenceId: evidenceFileId,
              reliability: SourceReliabilityTier.MEDIUM,
              confidenceScore: 0.95 // Direct transaction record
            }
          });
        }
      }

      return accountId;
    };

    const transactionsToCreate: any[] = [];
    const edgesToSync: any[] = [];

    const confidenceScore = calculateSourceReliability({
      sourceType: 'BANK',
      corroborationCount: 0,
      historicalAccuracy: 0.95
    });

    for (const row of rows) {
      rowNumber++;
      
      const senderName = row[mapping.senderNameColumn];
      const senderAcc = row[mapping.senderAccountColumn];
      const senderIfsc = row[mapping.senderIfscColumn];
      const receiverName = row[mapping.receiverNameColumn];
      const receiverAcc = row[mapping.receiverAccountColumn];
      const receiverIfsc = row[mapping.receiverIfscColumn];
      const amountStr = row[mapping.amountColumn];
      const timestampStr = row[mapping.timestampColumn];

      if (!senderAcc || !senderIfsc || !receiverAcc || !receiverIfsc || !amountStr || !timestampStr) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Missing required fields (need accounts, ifscs, amount, timestamp)`
        });
        continue;
      }

      const occurredAt = new Date(timestampStr);
      if (isNaN(occurredAt.getTime())) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Invalid date format: ${timestampStr}`
        });
        continue;
      }

      const amount = parseFloat(amountStr);
      if (isNaN(amount)) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Invalid amount: ${amountStr}`
        });
        continue;
      }

      // Determine Bank Name loosely from IFSC prefix if available
      const senderBankName = senderIfsc.substring(0, 4);
      const receiverBankName = receiverIfsc.substring(0, 4);

      const senderId = await processAccount(senderAcc, senderIfsc, senderBankName, senderName || '');
      const receiverId = await processAccount(receiverAcc, receiverIfsc, receiverBankName, receiverName || '');

      transactionsToCreate.push({
        caseId,
        fromAccountId: senderId,
        toAccountId: receiverId,
        amount,
        occurredAt,
        sourceEvidenceId: evidenceFileId,
        reliability: SourceReliabilityTier.MEDIUM,
        confidenceScore
      });

      edgesToSync.push({
        caseId,
        fromAccountId: senderId,
        fromAccountNumber: senderAcc,
        toAccountId: receiverId,
        toAccountNumber: receiverAcc,
        amount,
        occurredAt,
        confidenceScore,
        sourceEvidenceId: evidenceFileId,
      });
    }

    if (options?.dryRun) {
      summary.transactionsCreated = transactionsToCreate.length;
      return;
    }

    // Insert transactions sequentially in TX to get IDs
    for (let i = 0; i < transactionsToCreate.length; i++) {
      const createdRecord = await tx.transaction.create({
        data: transactionsToCreate[i]
      });
      
      edgesToSync[i].id = createdRecord.id;
      summary.transactionsCreated++;
    }

    // Sync edges to Neo4j
    for (const edge of edgesToSync) {
      await syncTransactionEdge(edge);
    }
  }, {
    timeout: 60000
  });

  return summary;
}
