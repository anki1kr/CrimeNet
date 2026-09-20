// @ts-nocheck
import prisma from '../../src/lib/db.js';
import { generateIndianName, generateIndianPhone, generateBankAccount } from './synthetic-generators/basics.js';
import { generateNetworkTopology, generateNetworkCalls, generateNetworkTransactions } from './synthetic-generators/network.js';
import { generateFirText } from './synthetic-generators/narratives.js';
import { syncPersonNode, syncCallEdge, syncTransactionEdge } from '../../src/graph/writer/index.js';
import { resolveExtractedPersons } from '../../src/services/entity-resolution.service.js';

async function main() {
  console.log('--- Starting Synthetic Graph Seed Pipeline ---');
  
  // 1. Create a dummy Station and Case
  const station = await prisma.policeStation.upsert({
    where: { id: 'station-1' },
    update: {},
    create: { id: 'station-1', name: 'Mumbai Central', code: 'MH-01', district: 'Mumbai', state: 'Maharashtra' }
  });

  const crimeCase = await prisma.case.create({
    data: {
      firNumber: 'FIR-' + Date.now(),
      offenseType: 'Organized Crime',
      narrative: 'A sprawling investigation into a synthetic organized crime syndicate.',
      status: 'OPEN',
      policeStationId: station.id,
      latitude: 19.0760,
      longitude: 72.8777,
    }
  });

  // 2. Acceptance Check Scenario: "same face, two FIRs, two different names"
  
  const suspectAlias1 = 'Rahul Sharma';
  const suspectAlias2 = 'R. S. alias Bhai';
  const phone1 = generateIndianPhone();
  
  const fir1Text = generateFirText(suspectAlias1, phone1);
  const fir2Text = generateFirText(suspectAlias2, phone1);
  
  // We feed this through the real `resolveExtractedPersons` pipeline.
  const extractedNamesFir1 = [suspectAlias1];
  const extractedNamesFir2 = [suspectAlias2];

  console.log('Running Entity Resolution pipeline for FIR 1...');
  await resolveExtractedPersons(extractedNamesFir1, mockCaseId);
  
  console.log('Running Entity Resolution pipeline for FIR 2...');
  await resolveExtractedPersons(extractedNamesFir2, mockCaseId);

  const p1 = await prisma.person.findFirst({ where: { fullName: suspectAlias1 }, orderBy: { createdAt: 'desc' } });
  const p2 = await prisma.person.findFirst({ where: { fullName: suspectAlias2 }, orderBy: { createdAt: 'desc' } });

  if (p1 && p2) {
    console.log(`Simulating Face Pipeline: Linking ${p1.fullName} and ${p2.fullName} via face-match candidate.`);
    await prisma.entityResolutionCandidate.create({
      data: {
        entityType: 'PERSON',
        sourcePersonId: p2.id,
        candidatePersonId: p1.id,
        matchMethod: 'FACE_EMBEDDING',
        confidenceScore: 0.96,
        status: 'PENDING'
      }
    });
  }

  // 3. Generate Caviar-style network
  console.log('Generating structured network topology...');
  const members = generateNetworkTopology();
  
  const dbMembers = [];
  for (const m of members) {
    const personName = generateIndianName();
    
    const p = await prisma.person.create({
      data: {
        fullName: personName,
        status: 'UNIDENTIFIED',
      }
    });

    const phone = await prisma.phone.create({
      data: { number: m.phone }
    });

    const bankAccount = await prisma.bankAccount.create({
      data: { accountNumber: m.account.accountNo, bankName: 'Demo Bank', ifsc: m.account.ifsc }
    });

    await prisma.ownership.create({
      data: {
        personId: p.id,
        assetType: 'PHONE',
        phoneId: phone.id
      }
    });

    await prisma.ownership.create({
      data: {
        personId: p.id,
        assetType: 'BANK_ACCOUNT',
        bankAccountId: bankAccount.id
      }
    });
    
    // Write Person node to Graph via real pipeline
    await syncPersonNode({
      id: p.id,
      fullName: p.fullName,
      aliases: p.aliases,
      status: p.status,
      updatedAt: new Date()
    });
    
    dbMembers.push({ member: m, dbPerson: p, phone, bankAccount });
  }

  // 4. Generate & Sync CallRecords
  console.log('Seeding Call Records (Graph Edges)...');
  const calls = generateNetworkCalls(members, crimeCase.id, 50);
  for (const c of calls) {
    const callerDb = dbMembers.find(dm => dm.member.phone === c.callerPhoneStr)!;
    const calleeDb = dbMembers.find(dm => dm.member.phone === c.calleePhoneStr)!;
    
    const record = await prisma.callRecord.create({
      data: {
        mockCaseId: crimeCase.id,
        callerPhoneId: callerDb.phone.id,
        calleePhoneId: calleeDb.phone.id,
        occurredAt: c.occurredAt,
        durationSeconds: c.durationSeconds,
        reliability: 'CORROBORATED',
        confidenceScore: 0.95
      },
      include: {
        callerPhone: true,
        calleePhone: true,
      }
    });

    await syncCallEdge({
      id: record.id,
      mockCaseId: record.mockCaseId,
      callerPhoneId: record.callerPhoneId,
      callerPhoneNumber: record.callerPhone.number,
      calleePhoneId: record.calleePhoneId,
      calleePhoneNumber: record.calleePhone.number,
      occurredAt: record.occurredAt,
      durationSeconds: record.durationSeconds,
      confidenceScore: record.confidenceScore,
      sourceEvidenceId: record.sourceEvidenceId
    });
  }

  // 5. Generate & Sync Transactions
  console.log('Seeding Financial Transactions (Graph Edges)...');
  const txs = generateNetworkTransactions(members, crimeCase.id, 30);
  for (const t of txs) {
    const fromDb = dbMembers.find(dm => dm.member.account.accountNo === t.fromAccountStr)!;
    const toDb = dbMembers.find(dm => dm.member.account.accountNo === t.toAccountStr)!;
    
    const record = await prisma.transaction.create({
      data: {
        mockCaseId: crimeCase.id,
        fromAccountId: fromDb.bankAccount.id,
        toAccountId: toDb.bankAccount.id,
        amount: t.amount,
        occurredAt: t.timestamp,
        reliability: 'HIGH',
        confidenceScore: 0.98
      },
      include: {
        fromAccount: true,
        toAccount: true,
      }
    });

    await syncTransactionEdge({
      id: record.id,
      mockCaseId: record.mockCaseId,
      fromAccountId: record.fromAccountId,
      fromAccountNumber: record.fromAccount.accountNumber,
      toAccountId: record.toAccountId,
      toAccountNumber: record.toAccount.accountNumber,
      amount: Number(record.amount),
      occurredAt: record.occurredAt,
      confidenceScore: record.confidenceScore,
      sourceEvidenceId: record.sourceEvidenceId
    });
  }

  console.log('--- Graph Seeding Complete! ---');
}

main().catch(console.error).finally(() => prisma.$disconnect());


