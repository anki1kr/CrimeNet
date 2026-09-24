import type { AuditLogEntry } from './types';

export const MOCK_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud_clw01a9k1000108l4ghv5792a',
    seq: 1429,
    actorType: 'USER',
    userId: 'usr_dsp_verma_991',
    user: {
      id: 'usr_dsp_verma_991',
      name: 'DSP Rajesh Verma',
      email: 'rajesh.verma@delhipolice.gov.in',
    },
    action: 'BREAK_GLASS',
    outcome: 'SUCCESS',
    requestId: 'req_8f110c73-4912-4eb2-a1b4-23910c48719a',
    sessionId: 'sess_993a401bca837190',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0 Safari/537.36 Sentinel-Client/3.1',
    caseId: 'CASE-DEL-2026-042',
    purpose: 'Exigent inquiry: Suspect crossing jurisdiction border towards Haryana without court transit order. Magistrate oral approval granted.',
    resourceType: 'case_docket',
    resourceId: 'DOCKET-DEL-042-ALPHA',
    metadata: {
      supervisorNotified: true,
      supervisorId: 'usr_cp_sharma_001',
      escalationLevel: 'EXIGENT_LEVEL_1',
      gpsCoords: '28.6139, 77.2090',
      clientFingerprint: 'fp_a9821ef37402'
    },
    before: {
      accessTier: 'STANDARD',
      sealedRecordsAccessible: false,
      activeWarrantRequired: true
    },
    after: {
      accessTier: 'BREAK_GLASS_ELEVATED',
      sealedRecordsAccessible: true,
      activeWarrantRequired: false,
      elevationExpiresAt: '2026-09-24T21:50:00.000Z'
    },
    ipAddress: '10.14.88.24',
    prevHash: 'e4a90c17281bc89a62319ef541280ab4417bfa632840c88591efcb4892019c43',
    entryHash: 'a8f5e1284d720b0821d3f9b48c1ea908861e6fb368297d2e0ccf3e29bbd714b1',
    createdAt: '2026-09-24T12:15:30.000Z'
  },
  {
    id: 'aud_clw01a9k1000208l4ghv5792b',
    seq: 1428,
    actorType: 'SYSTEM',
    userId: 'svc_tripwire_engine',
    user: {
      id: 'svc_tripwire_engine',
      name: 'Autonomous DLP Tripwire Sentinel',
      email: 'sentinel-tripwire@internal.system',
    },
    action: 'TRIPWIRE_HIT',
    outcome: 'DENIED',
    requestId: 'req_3910c441-2a18-47bc-9810-918237192837',
    sessionId: null,
    userAgent: 'Go-http-client/2.0 (SecurityTripwireDaemon/1.4)',
    caseId: 'CASE-MAH-2026-018',
    purpose: 'Automated honeytoken trap triggered: Unauthorized access attempt on decoys.',
    resourceType: 'evidence_decoy',
    resourceId: 'EVID-DECOY-BANK-RECORDS-2026.pdf',
    metadata: {
      attemptedByIp: '192.168.100.84',
      tokenPattern: 'CANARY_X9_FINANCIALS',
      alertDispatched: true,
      threatScore: 98
    },
    before: {
      trapStatus: 'ARMED',
      hitCount: 0
    },
    after: {
      trapStatus: 'TRIGGERED',
      hitCount: 1,
      offenderIsolated: true
    },
    ipAddress: '192.168.100.84',
    prevHash: 'bb82710492817264810293847561029384756102938475610293847561029384',
    entryHash: 'e4a90c17281bc89a62319ef541280ab4417bfa632840c88591efcb4892019c43',
    createdAt: '2026-09-24T12:02:11.000Z'
  },
  {
    id: 'aud_clw01a9k1000308l4ghv5792c',
    seq: 1427,
    actorType: 'USER',
    userId: 'usr_insp_ananya_412',
    user: {
      id: 'usr_insp_ananya_412',
      name: 'Inspector Ananya Rao',
      email: 'ananya.rao@mumbaipolice.gov.in',
    },
    action: 'CASE_UPDATE',
    outcome: 'SUCCESS',
    requestId: 'req_00281b37-8812-4fa0-b19c-982736192847',
    sessionId: 'sess_112093847561234a',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
    caseId: 'CASE-MAH-2026-018',
    purpose: 'Escalation of syndicate money laundering investigation per forensic financial report.',
    resourceType: 'case',
    resourceId: 'CASE-MAH-2026-018',
    metadata: {
      department: 'Cyber Crime & Financial Intelligence Unit',
      modifiedFieldCount: 3
    },
    before: {
      title: 'Suspicious overseas wire remittances — Bandra East',
      status: 'INVESTIGATION',
      severity: 'MEDIUM',
      classified: false,
      leadOfficer: 'SI Vikram Patil'
    },
    after: {
      title: 'Syndicate Hawala Remittances & Crypto Smuggling — Operation Vajra',
      status: 'CRITICAL_OPERATION',
      severity: 'CRITICAL',
      classified: true,
      leadOfficer: 'Inspector Ananya Rao'
    },
    ipAddress: '10.22.4.15',
    prevHash: '7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
    entryHash: 'bb82710492817264810293847561029384756102938475610293847561029384',
    createdAt: '2026-09-24T11:45:00.000Z'
  },
  {
    id: 'aud_clw01a9k1000408l4ghv5792d',
    seq: 1426,
    actorType: 'USER',
    userId: 'usr_unknown_analyst_12',
    user: {
      id: 'usr_unknown_analyst_12',
      name: 'Analyst K. Roy',
      email: 'k.roy@kolkatapolice.gov.in',
    },
    action: 'PERMISSION_DENIED',
    outcome: 'DENIED',
    requestId: 'req_dd719283-9910-410a-b221-192837461928',
    sessionId: 'sess_8829103948571625',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edge/125.0.0.0',
    caseId: 'CASE-DEL-2026-042',
    purpose: 'Direct query to intercept transcript table outside assigned division.',
    resourceType: 'intercept_transcript',
    resourceId: 'TRANSCRIPT-CDR-SEC-449',
    metadata: {
      requiredPermission: 'intercept:read',
      userRoles: ['CRIME_ANALYST'],
      policyEvaluated: 'ABAC_CASE_MEMBERSHIP_ENFORCED',
      violationType: 'NEED_TO_KNOW_RESTRICTION'
    },
    before: null,
    after: null,
    ipAddress: '172.16.20.91',
    prevHash: 'c812a819b9c922110190ee85f14897f2596e7368097b399d107147712f5a65d1',
    entryHash: '7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
    createdAt: '2026-09-24T11:12:45.000Z'
  },
  {
    id: 'aud_clw01a9k1000508l4ghv5792e',
    seq: 1425,
    actorType: 'SERVICE',
    userId: 'svc_ledger_anchor',
    user: {
      id: 'svc_ledger_anchor',
      name: 'Consortium Ledger Anchor Service',
      email: 'ledger-anchor@sentinel.service',
    },
    action: 'WARRANT_APPROVE',
    outcome: 'SUCCESS',
    requestId: 'req_81729384-1102-48aa-b91c-716253491827',
    sessionId: null,
    userAgent: 'CrimeNet-LedgerWorker/2.4 (ServiceDaemon)',
    caseId: 'CASE-DEL-2026-042',
    purpose: 'Consortium multi-sig ratification of Judicial Intercept Warrant HC/2026/091.',
    resourceType: 'warrant',
    resourceId: 'WRNT-DEL-HC-2026-091',
    metadata: {
      judgeId: 'HON_JUSTICE_MALHOTRA',
      jurisdiction: 'Delhi High Court',
      anchorTxId: 'tx_eth_anchor_992102938475',
      validityHours: 72
    },
    before: {
      status: 'PENDING_JUDICIAL_REVIEW',
      approvedBy: null,
      activeUntil: null
    },
    after: {
      status: 'EXECUTABLE',
      approvedBy: 'HON_JUSTICE_MALHOTRA',
      activeUntil: '2026-09-27T10:30:00.000Z',
      digitalSignature: 'SIG_ED25519_HC_DEL_44819'
    },
    ipAddress: '10.0.1.5',
    prevHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    entryHash: 'c812a819b9c922110190ee85f14897f2596e7368097b399d107147712f5a65d1',
    createdAt: '2026-09-24T10:30:00.000Z'
  },
  {
    id: 'aud_clw01a9k1000608l4ghv5792f',
    seq: 1424,
    actorType: 'USER',
    userId: 'usr_forensic_dr_sen_10',
    user: {
      id: 'usr_forensic_dr_sen_10',
      name: 'Dr. Debabrata Sen',
      email: 'd.sen@cfsldelhi.gov.in',
    },
    action: 'EVIDENCE_UPLOAD',
    outcome: 'SUCCESS',
    requestId: 'req_12093847-5612-4fab-9910-482716354819',
    sessionId: 'sess_3349182746501928',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/127.0.0.0 Safari/537.36',
    caseId: 'CASE-DEL-2026-042',
    purpose: 'Chain-of-custody ingest: Forensic bitstream clone of suspect Android device memory dump.',
    resourceType: 'evidence',
    resourceId: 'EVID-PHYS-DUMP-S23-MEM.dd',
    metadata: {
      sha256Hex: '3a7acb6f342e4fe2f0b48b5ed7b4360a4546543828313764a85f490d415f318f',
      fileSizeBytes: 274877906944,
      storageTier: 'COLD_VAULT_ENCRYPTED'
    },
    before: null,
    after: {
      fileName: 'EVID-PHYS-DUMP-S23-MEM.dd',
      hashSHA256: '3a7acb6f342e4fe2f0b48b5ed7b4360a4546543828313764a85f490d415f318f',
      status: 'VERIFIED_IMMUTABLE',
      sealedBy: 'Dr. Debabrata Sen'
    },
    ipAddress: '10.80.12.44',
    prevHash: 'd41d8cd98f00b204e9800998ecf8427e00000000000000000000000000000000',
    entryHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    createdAt: '2026-09-24T09:18:22.000Z'
  },
  {
    id: 'aud_clw01a9k1000708l4ghv5792g',
    seq: 1423,
    actorType: 'USER',
    userId: 'usr_dsp_verma_991',
    user: {
      id: 'usr_dsp_verma_991',
      name: 'DSP Rajesh Verma',
      email: 'rajesh.verma@delhipolice.gov.in',
    },
    action: 'LOGIN',
    outcome: 'SUCCESS',
    requestId: 'req_99281726-3847-4102-b881-273645192837',
    sessionId: 'sess_993a401bca837190',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0 Safari/537.36 Sentinel-Client/3.1',
    caseId: null,
    purpose: 'Standard officer shift authentication via hardware FIDO2 token.',
    resourceType: 'auth_session',
    resourceId: 'sess_993a401bca837190',
    metadata: {
      authMethod: 'FIDO2_HARDWARE_KEY + PIN',
      mfaVerified: true,
      workstationId: 'WS-HQ-CRIMENET-09'
    },
    before: null,
    after: {
      loginTime: '2026-09-24T08:30:15.000Z',
      activeStatus: true
    },
    ipAddress: '10.14.88.24',
    prevHash: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    entryHash: 'd41d8cd98f00b204e9800998ecf8427e00000000000000000000000000000000',
    createdAt: '2026-09-24T08:30:15.000Z'
  }
];
