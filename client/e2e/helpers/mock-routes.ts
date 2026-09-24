// @ts-nocheck
import type { Page } from '@playwright/test';

/**
 * Sets up comprehensive deterministic API mocks for Playwright e2e tests.
 * Prevents network flakiness, external dependencies, and dynamic timestamp drift.
 */
export async function setupAllMockRoutes(page: Page): Promise<void> {
  // 1. Better-Auth Session
  await page.route('**/api/auth/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'usr-io-1',
          name: 'Insp. Vikram Rathore',
          email: 'vikram.rathore@crimenet.local',
          role: 'ADMIN',
          policeStationId: 'ps-rohini',
        },
      }),
    });
  });

  // 2. RBAC Permissions
  await page.route('**/api/me/permissions', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ resource: '*', action: '*' }]),
    });
  });

  // 3. Telemetry endpoint
  await page.route('**/api/telemetry', async (route) => {
    await route.fulfill({
      status: 204,
      contentType: 'application/json',
      body: '',
    });
  });

  // 4. Dashboard Summary
  await page.route('**/api/dashboard/summary*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        role: 'INSPECTOR',
        openCases: [
          {
            id: 'case-001',
            title: 'Rohini Hawala Syndicate Investigation',
            evidenceReadiness: 85,
            updatedAt: '2026-09-24T06:00:00Z',
          },
          {
            id: 'case-002',
            title: 'Subzi Mandi Illicit Arms Ring',
            evidenceReadiness: 62,
            updatedAt: '2026-09-23T14:00:00Z',
          },
        ],
        evidencePipeline: {
          processing: 3,
          failed: 0,
          needsReview: 2,
        },
        accessRequests: [
          {
            id: 'req-01',
            resourceId: 'E-555',
            status: 'PENDING',
          },
        ],
        reviewTasks: {
          entityResolution: 4,
          faceCandidates: 2,
        },
        groupNotices: [
          {
            id: 'notice-1',
            message: 'Urgent: Cross-station ledger anchor verified for Case 101/2026',
            timestamp: '2026-09-24T05:30:00Z',
          },
        ],
        recentActivity: [
          {
            id: 'act-1',
            action: 'EVIDENCE_UPLOAD',
            timestamp: '2026-09-24T05:00:00Z',
          },
        ],
        lastUpdated: '2026-09-24T06:00:00Z',
      }),
    });
  });

  // 5. Cases List
  await page.route('**/api/cases', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'case-001',
              firNumber: 'FIR 101/2026',
              title: 'Rohini Hawala Conduit Operation',
              narrative: 'Extortion and money laundering ring active in Rohini.',
              status: 'UNDER_INVESTIGATION',
              classification: 'RESTRICTED',
              severity: 'CRITICAL',
              legalHold: true,
              evidenceReadiness: 85,
              policeStationId: 'ps-rohini',
              updatedAt: '2026-09-20T10:00:00.000Z',
              createdAt: '2026-09-18T08:00:00.000Z',
              assignedTo: [{ id: 'usr-io-1', name: 'Insp. Vikram Rathore', initials: 'VR' }],
            },
            {
              id: 'case-002',
              firNumber: 'FIR 102/2026',
              title: 'Subzi Mandi Arms Smuggling Syndicate',
              narrative: 'Interstate trafficking of illicit firearms.',
              status: 'OPEN',
              classification: 'SENSITIVE',
              severity: 'HIGH',
              legalHold: false,
              evidenceReadiness: 45,
              policeStationId: 'ps-rohini',
              updatedAt: '2026-09-21T12:00:00.000Z',
              createdAt: '2026-09-19T09:00:00.000Z',
              assignedTo: [{ id: 'usr-io-2', name: 'SI Rajesh Verma', initials: 'RV' }],
            },
          ],
        }),
      });
    } else {
      await route.continue();
    }
  });

  // 6. Case Details
  await page.route('**/api/cases/*', async (route) => {
    const url = route.request().url();
    if (url.includes('/timeline')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'ev-1',
              caseId: 'C-1234',
              type: 'call',
              title: 'Intercepted Burner Call #1',
              summary: 'Suspect placed 42s call to hawala courier.',
              timestamp: '2026-09-18T10:00:00.000Z',
              severity: 'high',
              reliability: 1,
              location: { address: 'Sector 18 Rohini', lat: 28.73, lng: 77.12 },
              entities: [{ id: 'ent-1', name: 'Rajesh Sharma', role: 'Caller' }],
              provenance: { verified: true, sourceType: 'CDR' },
            },
          ],
        }),
      });
    } else if (url.includes('/evidence')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'evid-1',
              title: 'Hard Disk Image - Rohini Safehouse',
              evidenceNumber: 'EV-2026-001',
              category: 'DIGITAL',
              sha256Hash: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
              status: 'VERIFIED',
              ledgerAnchored: true,
              classification: 'RESTRICTED',
              collectedAt: '2026-09-20T14:30:00Z',
            },
            {
              id: 'evid-2',
              title: 'CCTV Footage - Metro Exit Gate 2',
              evidenceNumber: 'EV-2026-002',
              category: 'VIDEO',
              sha256Hash: 'f0e1d2c3b4a5968778695a4b3c2d1e0f0e1d2c3b4a5968778695a4b3c2d1e0f',
              status: 'VERIFIED',
              ledgerAnchored: true,
              classification: 'SENSITIVE',
              collectedAt: '2026-09-21T09:15:00Z',
            },
          ],
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'C-1234',
            firNumber: 'FIR 101/2026',
            status: 'UNDER_INVESTIGATION',
            classification: 'RESTRICTED',
            title: 'Rohini Hawala Conduit Operation',
            narrative: 'Special cell investigation into interstate extortion syndicate.',
          },
        }),
      });
    }
  });

  // 7. Graph Endpoints
  await page.route('**/api/graph/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/centrality')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            { data: { personId: 'p-1', name: 'Rajesh Sharma', score: 0.92 } },
            { data: { personId: 'p-2', name: 'Amit Tyagi', score: 0.74 } },
          ],
        }),
      });
    } else if (url.includes('/edges')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [{ source: 'p-1', target: 'p-2', type: 'COMMUNICATED_WITH' }],
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
    }
  });

  // 8. Map Endpoints
  await page.route('**/api/map/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/zones')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { h3Index: '881f18b323fffff', riskScore: 88, incidentCount: 14, jurisdictionId: 'ps-rohini' },
          { h3Index: '881f18b321fffff', riskScore: 42, incidentCount: 4, jurisdictionId: 'ps-rohini' },
        ]),
      });
    } else if (url.includes('/incidents')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'inc-01',
            title: 'Extortion Call Intercept',
            offenseType: 'EXTORTION',
            latitude: 28.7041,
            longitude: 77.1025,
            timestamp: '2026-09-22T10:00:00Z',
          },
        ]),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    }
  });

  // 9. Security, Admin & Ledger Endpoints
  await page.route('**/api/security/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        integrity: { verified: true, chainHeight: 14208, lastHash: '8f9b...a102' },
        stats: { totalAudited: 52410, alertsToday: 2, pendingReviews: 3 },
      }),
    });
  });

  await page.route('**/api/ledger/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        blocks: [
          { blockHeight: 14208, hash: '0000a89f...b412', txCount: 14, timestamp: '2026-09-24T05:00:00Z' },
        ],
      }),
    });
  });

  await page.route('**/api/audit/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        events: [
          { id: 'aud-1', action: 'CASE_ACCESS', actor: 'Insp. Vikram Rathore', timestamp: '2026-09-24T05:45:00Z' },
        ],
      }),
    });
  });

  // 10. People / Entities
  await page.route('**/api/people**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'per-01',
            name: 'Rajesh Sharma',
            role: 'SUSPECT',
            clearanceRequired: true,
            status: 'ACTIVE',
          },
        ],
      }),
    });
  });
}
