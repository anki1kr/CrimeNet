import { fakerEN_IN as faker } from '@faker-js/faker';
import { generateIndianPhone, generateBankAccount } from './basics.js';

export interface NetworkMember {
  id: string; // pseudo-id
  role: 'LEADER' | 'LIEUTENANT' | 'PERIPHERAL';
  phone: string;
  account: { ifsc: string; accountNo: string };
}

/**
 * Generates a Caviar-style hierarchy structure.
 * 1 Leader -> 2-3 Lieutenants -> 5-10 Peripheral members each.
 */
export function generateNetworkTopology(): NetworkMember[] {
  const members: NetworkMember[] = [];
  
  // 1 Leader
  members.push({
    id: 'L1',
    role: 'LEADER',
    phone: generateIndianPhone(),
    account: generateBankAccount()
  });

  // 2 Lieutenants
  for (let i = 1; i <= 2; i++) {
    members.push({
      id: `LT${i}`,
      role: 'LIEUTENANT',
      phone: generateIndianPhone(),
      account: generateBankAccount()
    });
  }

  // 6 Peripheral
  for (let i = 1; i <= 6; i++) {
    members.push({
      id: `P${i}`,
      role: 'PERIPHERAL',
      phone: generateIndianPhone(),
      account: generateBankAccount()
    });
  }
  
  return members;
}

export function generateNetworkCalls(members: NetworkMember[], caseId: string, count = 50) {
  const calls = [];
  const leader = members.find(m => m.role === 'LEADER')!;
  const lts = members.filter(m => m.role === 'LIEUTENANT');
  const periphs = members.filter(m => m.role === 'PERIPHERAL');

  for (let i = 0; i < count; i++) {
    let caller, callee;
    const rand = Math.random();
    
    // Strict hierarchy: Peripherals only talk to LTs (60%). LTs talk to Leader (30%). Occasional random (10%).
    if (rand < 0.6) {
      caller = faker.helpers.arrayElement(periphs);
      callee = faker.helpers.arrayElement(lts);
    } else if (rand < 0.9) {
      caller = faker.helpers.arrayElement(lts);
      callee = leader;
    } else {
      caller = faker.helpers.arrayElement(members);
      callee = faker.helpers.arrayElement(members);
    }

    if (caller === callee) continue;

    calls.push({
      caseId,
      callerPhoneStr: caller.phone,
      calleePhoneStr: callee.phone,
      occurredAt: faker.date.recent({ days: 30 }),
      durationSeconds: faker.number.int({ min: 10, max: 1200 })
    });
  }
  return calls;
}

export function generateNetworkTransactions(members: NetworkMember[], caseId: string, count = 30) {
  const txs = [];
  const leader = members.find(m => m.role === 'LEADER')!;
  const lts = members.filter(m => m.role === 'LIEUTENANT');
  const periphs = members.filter(m => m.role === 'PERIPHERAL');

  for (let i = 0; i < count; i++) {
    let from, to;
    // Money flows UP the hierarchy: Peripheral -> LT -> Leader
    if (Math.random() < 0.7) {
      from = faker.helpers.arrayElement(periphs);
      to = faker.helpers.arrayElement(lts);
    } else {
      from = faker.helpers.arrayElement(lts);
      to = leader;
    }

    txs.push({
      caseId,
      fromAccountStr: from.account.accountNo,
      fromIfsc: from.account.ifsc,
      toAccountStr: to.account.accountNo,
      toIfsc: to.account.ifsc,
      amount: faker.number.int({ min: 5000, max: 500000 }),
      timestamp: faker.date.recent({ days: 30 })
    });
  }
  return txs;
}
