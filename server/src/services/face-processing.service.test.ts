// @ts-nocheck
import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { processFaceEmbeddings } from './face-processing.service.js';

let dbUpdates: any[] = [];
let dbCreates: any[] = [];
let dbCases: any[] = [];

mock.module('../lib/db.js', () => ({
  default: {
    case: {
      findMany: async (args: any) => {
        return dbCases.filter(c => {
          console.log(args.where, c.firNumber); if (args.where?.firNumber?.contains && c.firNumber.includes(args.where.firNumber.contains)) {
            return true;
          }
          return false;
        });
      }
    },
    faceEmbedding: {
      create: async (args: any) => {
        const row = { id: 'face_123', ...args.data };
        dbCreates.push(row);
        return row;
      },
      update: async (args: any) => {
        dbUpdates.push(args.data);
        return { ...args.where, ...args.data };
      }
    }
  }
}));

mock.module('../lib/r2.js', () => ({
  downloadFromR2: async () => Buffer.from('fake-image-bytes')
}));

mock.module('../inngest/client.js', () => ({
  inngest: { send: async () => {} }
}));

mock.module('../face-recognition/face-identity-resolution.service.js', () => ({
  resolveNewFaceIdentity: async () => {}
}));

// We'll control matchFace per test
let mockCandidates: any[] = [];
mock.module('../face-recognition/face-match.service.js', () => ({
  matchFace: async () => mockCandidates
}));

// Mock fetch for the python service call
const originalFetch = global.fetch;

describe('processFaceEmbeddings', () => {
  beforeEach(() => {
    dbUpdates = [];
    dbCreates = [];
    dbCases = [];
    mockCandidates = [];
    global.fetch = mock(async (url: string) => {
      return {
        ok: true,
        json: async () => ({
          faces: [
            { bbox: [0,0,10,10], det_score: 0.99, embedding: [0.1, 0.2] }
          ]
        })
      } as any;
    });
  });

  it('surfaces a hinted candidate as PENDING if filename matches pattern', async () => {
    // Setup a case with a matching FIR prefix and a person
    dbCases.push({
      id: 'case_1',
      firNumber: '1a2b3c4d',
      policeStationId: 'station_1',
      personLinks: [{ personId: 'person_hinted', person: { id: 'person_hinted' } }]
    });

    // Run processing with a filename that has the hint
    await processFaceEmbeddings('ev_1', 'key', 'station_1', '1a2b3c4d_JohnDoe.jpg');

    // Should have created one face embedding row initially
    expect(dbCreates.length).toBe(1);

    // Should have updated it with the hinted person as PENDING
    expect(dbUpdates.length).toBe(1);
    expect(dbUpdates[0].personId).toBe('person_hinted');
    expect(dbUpdates[0].status).toBe('PENDING'); // Crucial: NEVER auto-confirm
  });

  it('prioritizes hinted candidate even if there are other biometric matches', async () => {
    dbCases.push({
      id: 'case_1',
      firNumber: 'hint99',
      policeStationId: 'station_1',
      personLinks: [{ personId: 'person_hinted', person: { id: 'person_hinted' } }]
    });

    // Provide biometric matches: someone else scored higher (0.9), but hinted is present (0.75)
    mockCandidates = [
      { person: { id: 'person_other' }, score: 0.9 },
      { person: { id: 'person_hinted' }, score: 0.75 }
    ];

    await processFaceEmbeddings('ev_1', 'key', 'station_1', 'hint99_Face.jpg');

    expect(dbUpdates.length).toBe(1);
    // It should have selected the hinted person over the higher-scoring person
    expect(dbUpdates[0].personId).toBe('person_hinted');
    expect(dbUpdates[0].status).toBe('PENDING');
  });

  it('uses highest scoring biometric match if no filename hint is provided', async () => {
    mockCandidates = [
      { person: { id: 'person_other' }, score: 0.9 },
      { person: { id: 'person_lower' }, score: 0.75 }
    ];

    await processFaceEmbeddings('ev_1', 'key', 'station_1', undefined); // no hint

    expect(dbUpdates.length).toBe(1);
    // Picks the best biometric match
    expect(dbUpdates[0].personId).toBe('person_other');
    expect(dbUpdates[0].status).toBe('PENDING');
  });
});

