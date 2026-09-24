import type {
  GraphInspectorEntity,
  GraphCommunity,
  GraphProvenance
} from './types';

export const MOCK_COMMUNITIES: GraphCommunity[] = [
  { id: 'all', name: 'All Communities', color: '#6366f1', nodeCount: 52, size: 52 },
  { id: '1', name: 'Cluster 1: Hawala & Laundering Ring', color: '#f59e0b', nodeCount: 18, size: 18, description: 'High volume banking transfers through shell accounts' },
  { id: '2', name: 'Cluster 2: SIM Mules & Tele-calling', color: '#ec4899', nodeCount: 22, size: 22, description: 'Dense CDR cluster operating from Mewat region' },
  { id: '3', name: 'Cluster 3: Field Couriers & Logistics', color: '#10b981', nodeCount: 12, size: 12, description: 'Physical co-occurrences and vehicle movements' }
];

export const MOCK_PROVENANCES: Record<string, GraphProvenance> = {
  cdr_july: {
    id: 'prov-cdr-01',
    evidenceFileId: 'ev-file-8891',
    fileName: 'CDR_Airtel_Target_MSISDN_9810123456.csv',
    sourceType: 'CDR',
    reliability: 'CORROBORATED',
    confidenceScore: 0.98,
    sha256Hash: '4f9c2d1b8e7a63450912fa89bca1e4f620847d10c28394ef11a689025cbba412',
    ledgerTxId: 'tx-ledger-0x89ab12cd45ef',
    uploadedAt: '2026-09-01T10:30:00Z',
    extractedSnippet: 'Row 482: 9810123456 -> 9876543210, Dur: 312s, Tower: NOIDA_SEC62_01'
  },
  bank_stmt: {
    id: 'prov-bank-01',
    evidenceFileId: 'ev-file-9923',
    fileName: 'HDFC_Statement_Acct_50100489128819.pdf',
    sourceType: 'BANK_STATEMENT',
    reliability: 'HIGH',
    confidenceScore: 0.95,
    sha256Hash: '8a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d',
    ledgerTxId: 'tx-ledger-0x34ef56ab78cd',
    uploadedAt: '2026-09-05T14:15:00Z',
    extractedSnippet: 'IMPS/P2A/202609051412/To: Amit Verma/Amt: INR 4,50,000.00'
  },
  fir_doc: {
    id: 'prov-fir-01',
    evidenceFileId: 'ev-file-7711',
    fileName: 'FIR_142_2026_Cyber_Crime_PS.pdf',
    sourceType: 'FIR',
    reliability: 'CORROBORATED',
    confidenceScore: 1.0,
    sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ledgerTxId: 'tx-ledger-0x12cd34ef56ab',
    uploadedAt: '2026-08-28T09:00:00Z',
    extractedSnippet: 'U/S 419, 420 IPC & 66D IT Act regarding coordinated investment fraud syndicate'
  },
  cctv_sighting: {
    id: 'prov-cctv-01',
    evidenceFileId: 'ev-file-6604',
    fileName: 'CCTV_ATM_ConnaughtPlace_Cam02.mp4',
    sourceType: 'SURVEILLANCE',
    reliability: 'MEDIUM',
    confidenceScore: 0.82,
    sha256Hash: 'c7be1a2389fd4e55aa128394bc87123490feaa442312bb0994821aef4567abcd',
    ledgerTxId: 'tx-ledger-0x78ab90cd12ef',
    uploadedAt: '2026-09-12T16:45:00Z',
    extractedSnippet: 'Facial recognition match 82.4% with Person ID p_rajesh_01 at SBI ATM'
  }
};

const rajeshTimeline = [
  {
    id: 'evt-01',
    occurredAt: '2026-08-28T09:30:00Z',
    type: 'FIR_EVENT',
    title: 'Named in Case FIR-142/2026',
    description: 'Named as alleged ringleader of multi-tier cyber investment fraud network',
    location: 'Cyber Crime PS, New Delhi',
    reliability: 'CORROBORATED' as const,
    provenanceId: 'prov-fir-01'
  },
  {
    id: 'evt-02',
    occurredAt: '2026-09-02T11:45:10Z',
    type: 'CALL_RECORD',
    title: 'High-duration Call to SIM Mule Handler',
    description: 'Outgoing voice call lasting 312 seconds via Sector 62 Noida Cell Tower',
    counterpartId: 'phone_vikram',
    counterpartLabel: '+91 98765 43210 (Vikram Sharma)',
    location: 'Sector 62, Noida Tower 01',
    reliability: 'CORROBORATED' as const,
    provenanceId: 'prov-cdr-01'
  },
  {
    id: 'evt-03',
    occurredAt: '2026-09-05T14:12:00Z',
    type: 'TRANSACTION',
    title: 'IMPS Outflow to Shell Account',
    description: 'Layering transfer categorized as high-value anomaly by GDS network detector',
    counterpartId: 'acct_amit',
    counterpartLabel: 'SBI A/C ••••4412 (Amit Verma)',
    amount: 450000,
    currency: 'INR',
    reliability: 'HIGH' as const,
    provenanceId: 'prov-bank-01'
  },
  {
    id: 'evt-04',
    occurredAt: '2026-09-12T16:20:00Z',
    type: 'CO_OCCURRENCE',
    title: 'ATM Cash Withdrawal Sighting',
    description: 'Facial recognition detection at Connaught Place ATM matching syndicate pattern',
    location: 'SBI ATM, Inner Circle, Connaught Place',
    reliability: 'MEDIUM' as const,
    provenanceId: 'prov-cctv-01'
  },
  {
    id: 'evt-05',
    occurredAt: '2026-09-18T20:10:00Z',
    type: 'CALL_RECORD',
    title: 'Burst Telecom Session with Dubai Gateway',
    description: 'VOIP/International roaming packet burst recorded across 18 minutes',
    counterpartId: 'phone_intl',
    counterpartLabel: '+971 50 123 4567 (Unregistered Gateway)',
    reliability: 'HIGH' as const,
    provenanceId: 'prov-cdr-01'
  }
];

export const MOCK_ENTITY_PERSON: GraphInspectorEntity = {
  id: 'p_rajesh_01',
  type: 'PERSON',
  label: 'Rajesh Kumar @ Goldy',
  status: 'IDENTIFIED',
  identitySource: 'CONFIRMED',
  isMinor: false,
  communityId: '1',
  centralityScore: 0.88,
  riskScore: 0.92,
  identifiers: [
    { key: 'alias', label: 'Aliases / Monikers', value: 'Goldy, RK, Bhaiya Ji', verified: true },
    { key: 'dob', label: 'Date of Birth', value: '14 Nov 1984 (Age 41)' },
    { key: 'gender', label: 'Gender', value: 'Male' },
    { key: 'phone', label: 'Primary Phone', value: '+91 98101 23456', isSensitive: false, verified: true },
    { key: 'aadhaar_hash', label: 'Aadhaar Hash (UIDAI)', value: 'SHA256:7f83b1657ff1...4892', isSensitive: true },
    { key: 'pan', label: 'PAN Card', value: 'ABC PK 8492 M', isSensitive: true, verified: true },
    { key: 'bank_acct', label: 'Primary Account', value: 'HDFC Bank ••••8819', isSensitive: true }
  ],
  timelineEvents: rajeshTimeline,
  timeline: rajeshTimeline,
  provenance: [
    MOCK_PROVENANCES.fir_doc,
    MOCK_PROVENANCES.cdr_july,
    MOCK_PROVENANCES.bank_stmt,
    MOCK_PROVENANCES.cctv_sighting
  ],
  notes: [
    'Suspect frequently switches handsets; 4 distinct IMEIs observed in 60-day CDR history.',
    'Bank account exhibits rapid cash drain within 10 minutes of deposit.',
    'Entity Resolution candidate with Person #p_unknown_891 (91% name + photo similarity).'
  ]
};

const phoneTimeline = [
  {
    id: 'evt-p1',
    occurredAt: '2026-08-25T08:15:00Z',
    type: 'CALL_RECORD',
    title: 'First CDR Activity in Case Window',
    description: 'Inbound SMS from Banking OTP Gateway',
    reliability: 'CORROBORATED' as const,
    provenanceId: 'prov-cdr-01'
  },
  {
    id: 'evt-p2',
    occurredAt: '2026-09-02T11:45:10Z',
    type: 'CALL_RECORD',
    title: 'Call with Rajesh Kumar',
    description: '312s voice MO session',
    counterpartLabel: 'Rajesh Kumar @ Goldy',
    reliability: 'CORROBORATED' as const,
    provenanceId: 'prov-cdr-01'
  }
];

export const MOCK_ENTITY_PHONE: GraphInspectorEntity = {
  id: 'phone_target_01',
  type: 'PHONE',
  label: '+91 98101 23456',
  status: 'IDENTIFIED',
  identitySource: 'CONFIRMED',
  communityId: '2',
  centralityScore: 0.74,
  riskScore: 0.85,
  identifiers: [
    { key: 'msisdn', label: 'E.164 MSISDN', value: '+91 98101 23456', verified: true },
    { key: 'carrier', label: 'Telecom Operator', value: 'Bharti Airtel (Delhi-NCR Circle)' },
    { key: 'imei_1', label: 'Primary IMEI', value: '864209041234567', verified: true },
    { key: 'imei_2', label: 'Secondary IMEI', value: '864209049876543' },
    { key: 'imsi', label: 'IMSI', value: '404450123456789', isSensitive: true },
    { key: 'subscriber', label: 'CAF Registered Name', value: 'Dinesh Lal (Mule / Fraudulent CAF)' }
  ],
  timelineEvents: phoneTimeline,
  timeline: phoneTimeline,
  provenance: [MOCK_PROVENANCES.cdr_july],
  notes: ['CAF document verified to use fake Aadhaar Xerox during SIM activation.']
};

const bankTimeline = [
  {
    id: 'evt-b1',
    occurredAt: '2026-09-05T14:12:00Z',
    type: 'TRANSACTION',
    title: 'Layering Transfer to Amit Verma',
    description: 'IMPS Outward ₹4,50,000.00',
    amount: 450000,
    currency: 'INR',
    reliability: 'HIGH' as const,
    provenanceId: 'prov-bank-01'
  }
];

export const MOCK_ENTITY_BANK: GraphInspectorEntity = {
  id: 'acct_shell_8819',
  type: 'BANK_ACCOUNT',
  label: 'HDFC A/C ••••8819',
  status: 'IDENTIFIED',
  communityId: '1',
  centralityScore: 0.91,
  riskScore: 0.94,
  identifiers: [
    { key: 'bank_name', label: 'Bank Name', value: 'HDFC Bank Ltd.' },
    { key: 'account_number', label: 'Account Number', value: '50100489128819', isSensitive: true },
    { key: 'ifsc', label: 'IFSC Code', value: 'HDFC0001234 (Connaught Place Branch)' },
    { key: 'vpa', label: 'UPI VPA', value: 'goldy88@okhdfcbank', verified: true },
    { key: 'holder_name', label: 'Holder Name', value: 'RK Enterprises (Sole Prop)' }
  ],
  timelineEvents: bankTimeline,
  timeline: bankTimeline,
  provenance: [MOCK_PROVENANCES.bank_stmt],
  notes: ['Flagged under AML rule: 14 incoming UPI payments followed by immediate RTGS/IMPS total drain.']
};

export const MOCK_TIMELINE_EDGES = [
  {
    id: 'edge-01',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'phone_target_01',
    targetLabel: '+91 98101 23456',
    type: 'OWNERSHIP',
    label: 'Owns Phone',
    occurredAt: '2026-08-25T08:00:00Z',
    confidenceScore: 0.94,
    reliability: 'CORROBORATED' as const
  },
  {
    id: 'edge-02',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'acct_shell_8819',
    targetLabel: 'HDFC A/C ••••8819',
    type: 'OWNERSHIP',
    label: 'Signatory',
    occurredAt: '2026-08-26T10:00:00Z',
    confidenceScore: 0.98,
    reliability: 'HIGH' as const
  },
  {
    id: 'edge-03',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'p_vikram_02',
    targetLabel: 'Vikram Sharma',
    type: 'CALL_RECORD',
    label: 'Voice Call (312s)',
    occurredAt: '2026-09-02T11:45:10Z',
    confidenceScore: 0.99,
    reliability: 'CORROBORATED' as const
  },
  {
    id: 'edge-04',
    source: 'acct_shell_8819',
    sourceLabel: 'HDFC A/C ••••8819',
    target: 'acct_amit_4412',
    targetLabel: 'SBI A/C ••••4412',
    type: 'TRANSACTION',
    label: 'IMPS ₹4,50,000',
    occurredAt: '2026-09-05T14:12:00Z',
    confidenceScore: 0.97,
    reliability: 'HIGH' as const,
    amount: 450000
  },
  {
    id: 'edge-05',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'loc_cp_atm',
    targetLabel: 'SBI ATM Connaught Place',
    type: 'PHYSICAL_PROXIMITY',
    label: 'CCTV Sighting (82%)',
    occurredAt: '2026-09-12T16:20:00Z',
    confidenceScore: 0.82,
    reliability: 'MEDIUM' as const
  },
  {
    id: 'edge-06',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'p_mule_kiran',
    targetLabel: 'Kiran Devi',
    type: 'CO_OCCURRENCE',
    label: 'Observed Together',
    occurredAt: '2026-09-15T12:30:00Z',
    confidenceScore: 0.76,
    reliability: 'MEDIUM' as const
  },
  {
    id: 'edge-07',
    source: 'phone_target_01',
    sourceLabel: '+91 98101 23456',
    target: 'phone_dubai_gateway',
    targetLabel: '+971 50 123 4567',
    type: 'CALL_RECORD',
    label: 'Roaming Call (18m)',
    occurredAt: '2026-09-18T20:10:00Z',
    confidenceScore: 0.95,
    reliability: 'HIGH' as const
  },
  {
    id: 'edge-08',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'veh_scorpio_4321',
    targetLabel: 'Scorpio DL 01 AB 4321',
    type: 'OWNERSHIP',
    label: 'Registered Owner',
    occurredAt: '2026-09-20T09:00:00Z',
    confidenceScore: 0.91,
    reliability: 'CORROBORATED' as const
  },
  {
    id: 'edge-09',
    source: 'p_rajesh_01',
    sourceLabel: 'Rajesh Kumar',
    target: 'p_dubai_boss',
    targetLabel: 'Farhan Bhai @ Dubai',
    type: 'PREDICTED_LINK',
    label: 'Predicted Link (Score 0.87)',
    occurredAt: '2026-09-22T14:00:00Z',
    confidenceScore: 0.87,
    reliability: 'MEDIUM' as const
  },
  {
    id: 'edge-10',
    source: 'acct_shell_8819',
    sourceLabel: 'HDFC A/C ••••8819',
    target: 'acct_crypto_otc',
    targetLabel: 'OTC Desk Escrow',
    type: 'TRANSACTION',
    label: 'RTGS ₹18,00,000',
    occurredAt: '2026-09-23T18:45:00Z',
    confidenceScore: 0.96,
    reliability: 'HIGH' as const,
    amount: 1800000
  }
];
