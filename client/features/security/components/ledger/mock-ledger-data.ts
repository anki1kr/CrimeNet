import type { AnchoredObject } from './types';

export const MOCK_ANCHORED_OBJECTS: AnchoredObject[] = [
  {
    seq: 1428,
    id: "f82b7c19-3b91-4e92-a1b7-90c76e1a4d01",
    type: "EVIDENCE_HASH",
    category: "evidence",
    resourceType: "evidence",
    resourceId: "EVID-2026-8812-CCTV-CAM4.mp4",
    title: "CCTV Perimeter Stream #04 (Sector 9)",
    payloadHash: "6c2b184f47981ad6f31626a5c13b73059ff974a6211833c8ef77fa8f6e2b10a4",
    entryHash: "a8f5e1284d720b0821d3f9b48c1ea908861e6fb368297d2e0ccf3e29bbd714b1",
    prevHash: "e4a90c17281bc89a62319ef541280ab4417bfa632840c88591efcb4892019c43",
    signature: "MEUCIQDf3consortium_sig_92a_ed25519",
    signerKeyId: "ed25519:delhi-police-node-01",
    createdAt: "2026-09-24T10:15:30.000Z",
    verified: true,
    caseId: "CASE-DEL-2026-042",
    checkpointRoot: "9f8e7d6c5b4a31201928374655aaeeff00112233445566778899aabbccddeeff",
    merkleProof: [
      { hash: "2e4b8a1c90f3...4821", direction: "right", level: 1 },
      { hash: "7c3d1e5b2a4f...9910", direction: "left", level: 2 },
      { hash: "9f8e7d6c5b4a...eeff", direction: "right", level: 3 }
    ]
  },
  {
    seq: 1427,
    id: "e4a90c17-281b-4c89-a623-19ef541280ab",
    type: "WARRANT_GRANT",
    category: "warrant",
    resourceType: "warrant",
    resourceId: "WRNT-BOMBAY-HC-4402",
    title: "Judicial Intercept Warrant — Bombay High Court",
    payloadHash: "5f8a923184bc09ef281c7462849182301984271bc98401928374182930417284",
    entryHash: "e4a90c17281bc89a62319ef541280ab4417bfa632840c88591efcb4892019c43",
    prevHash: "bb82710492817264810293847561029384756102938475610293847561029384",
    signature: "MEQCIBz4consortium_sig_88c_ed25519",
    signerKeyId: "ed25519:judicial-portal-mh",
    createdAt: "2026-09-24T09:42:15.000Z",
    verified: true,
    caseId: "CASE-MUM-2026-019",
    checkpointRoot: "9f8e7d6c5b4a31201928374655aaeeff00112233445566778899aabbccddeeff",
    merkleProof: [
      { hash: "1a2b3c4d5e6f...7788", direction: "left", level: 1 },
      { hash: "7c3d1e5b2a4f...9910", direction: "right", level: 2 }
    ]
  },
  {
    seq: 1426,
    id: "bb827104-9281-7264-8102-938475610293",
    type: "CHECKPOINT",
    category: "checkpoint",
    resourceType: "checkpoint",
    resourceId: "CHKPT-EPOCH-142",
    title: "Consortium Merkle Checkpoint (Seq 1400-1425)",
    payloadHash: "9f8e7d6c5b4a31201928374655aaeeff00112233445566778899aabbccddeeff",
    entryHash: "bb82710492817264810293847561029384756102938475610293847561029384",
    prevHash: "7a6b5c4d3e2f109876543210fedcba9876543210abcdef0123456789abcdef01",
    signature: "MEUCIQDm9consortium_sig_consensus_root",
    signerKeyId: "ed25519:consortium-root-notary",
    createdAt: "2026-09-24T08:00:00.000Z",
    verified: true,
    caseId: "SYSTEM",
    checkpointRoot: "9f8e7d6c5b4a31201928374655aaeeff00112233445566778899aabbccddeeff",
    merkleProof: [
      { hash: "root_self_contained", direction: "left", level: 1 }
    ]
  },
  {
    seq: 1425,
    id: "7a6b5c4d-3e2f-1098-7654-3210fedcba98",
    type: "EXPORT_MANIFEST",
    category: "export",
    resourceType: "export",
    resourceId: "EXP-CR-2026-1049-DISCOVERY.tar",
    title: "Tamper-Evident Court Discovery Bundle (Sec 65B)",
    payloadHash: "3184920194827163849102938475610293847561029384756102938475610293",
    entryHash: "7a6b5c4d3e2f109876543210fedcba9876543210abcdef0123456789abcdef01",
    prevHash: "0918273645102938475610293847561029384756102938475610293847561029",
    signature: "MEQCIBk1consortium_sig_export_seal",
    signerKeyId: "ed25519:delhi-police-node-01",
    createdAt: "2026-09-24T07:15:22.000Z",
    verified: true,
    caseId: "CASE-DEL-2026-042",
    checkpointRoot: "887766554433221100ffeeddccbbaa99887766554433221100ffeeddccbbaa99",
    merkleProof: [
      { hash: "3e4f5a6b7c...1122", direction: "left", level: 1 },
      { hash: "8877665544...aa99", direction: "right", level: 2 }
    ]
  },
  {
    seq: 1424,
    id: "09182736-4510-2938-4756-102938475610",
    type: "EVIDENCE_HASH",
    category: "evidence",
    resourceType: "evidence",
    resourceId: "EVID-2026-9041-CALL-REC.flac",
    title: "Encrypted VoIP Wiretap Stream Extract",
    payloadHash: "445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233",
    entryHash: "0918273645102938475610293847561029384756102938475610293847561029",
    prevHash: "fedcba9876543210abcdef0123456789abcdef0123456789abcdef0123456789",
    signature: "MEUCIQCv7consortium_sig_audio_intercept",
    signerKeyId: "ed25519:blr-cyber-cell-02",
    createdAt: "2026-09-23T22:30:10.000Z",
    verified: true,
    caseId: "CASE-BLR-2026-118",
    checkpointRoot: "887766554433221100ffeeddccbbaa99887766554433221100ffeeddccbbaa99",
    merkleProof: [
      { hash: "99aabbccdd...3344", direction: "right", level: 1 },
      { hash: "8877665544...aa99", direction: "left", level: 2 }
    ]
  },
  {
    seq: 1423,
    id: "fedcba98-7654-3210-abcd-ef0123456789",
    type: "GRAPH_SNAPSHOT",
    category: "checkpoint",
    resourceType: "checkpoint",
    resourceId: "SNAP-NEO4J-GDS-2026-09-23",
    title: "CrimeNet Entity Graph Snapshot & PageRank",
    payloadHash: "11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff",
    entryHash: "fedcba9876543210abcdef0123456789abcdef0123456789abcdef0123456789",
    prevHash: "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
    signature: "MEQCIAy1consortium_sig_graph_state",
    signerKeyId: "ed25519:consortium-root-notary",
    createdAt: "2026-09-23T20:00:00.000Z",
    verified: true,
    caseId: "SYSTEM",
    checkpointRoot: "887766554433221100ffeeddccbbaa99887766554433221100ffeeddccbbaa99",
    merkleProof: [
      { hash: "aa11bb22cc...ff00", direction: "left", level: 1 }
    ]
  },
  {
    seq: 1422,
    id: "12345678-90ab-cdef-1234-567890abcdef",
    type: "WARRANT_REVOKE",
    category: "warrant",
    resourceType: "warrant",
    resourceId: "WRNT-REV-2026-003",
    title: "Surveillance Cessation / Warrant Expiry",
    payloadHash: "99887766554433221100ffeeddccbbaa99887766554433221100ffeeddccbbaa",
    entryHash: "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
    prevHash: "fedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321",
    signature: "MEUCIQDg0consortium_sig_revoke_warrant",
    signerKeyId: "ed25519:judicial-portal-kol",
    createdAt: "2026-09-23T18:12:00.000Z",
    verified: true,
    caseId: "CASE-KOL-2026-081",
    checkpointRoot: "887766554433221100ffeeddccbbaa99887766554433221100ffeeddccbbaa99",
    merkleProof: [
      { hash: "0011223344...5566", direction: "right", level: 1 }
    ]
  }
];
