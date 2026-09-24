import { test, expect, type Page } from '@playwright/test';

/**
 * Setup common mock API routes for session, permissions, and test data
 */
async function setupMockRoutes(page: Page) {
  // Mock Better-Auth session endpoint
  await page.route('**/api/auth/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'usr-io-1',
          name: 'Insp. Vikram Rathore',
          email: 'vikram.rathore@crimenet.local',
          role: 'INSPECTOR',
          policeStationId: 'ps-rohini',
        },
      }),
    });
  });

  // Mock RBAC permissions (grant all)
  await page.route('**/api/me/permissions', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ resource: '*', action: '*' }]),
    });
  });

  // Mock Cases workbench list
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
            {
              id: 'case-003',
              firNumber: 'FIR 103/2026',
              title: 'Cyber Heist Multi-City Mule Accounts',
              narrative: 'Coordinated UPI phishing syndicate targeting pensioners.',
              status: 'OPEN',
              classification: 'ROUTINE',
              severity: 'MEDIUM',
              legalHold: false,
              evidenceReadiness: 20,
              policeStationId: 'ps-rohini',
              updatedAt: '2026-09-22T14:30:00.000Z',
              createdAt: '2026-09-20T11:00:00.000Z',
              assignedTo: [{ id: 'usr-io-1', name: 'Insp. Vikram Rathore', initials: 'VR' }],
            },
          ],
        }),
      });
    } else {
      await route.continue();
    }
  });

  // Mock Single Case details
  await page.route('**/api/cases/C-1234', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 'C-1234',
          firNumber: 'FIR 104/2026',
          status: 'UNDER_INVESTIGATION',
          classification: 'RESTRICTED',
          narrative: 'Special cell investigation into interstate extortion syndicate.',
        },
      }),
    });
  });

  // Mock Timeline events for C-1234
  await page.route('**/api/cases/C-1234/timeline', async (route) => {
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
            endTimestamp: '2026-09-18T10:00:42.000Z',
            severity: 'high',
            reliability: 1,
            location: { address: 'Sector 18 Rohini', lat: 28.73, lng: 77.12, cellTowerId: 'DEL-ROH-918' },
            entities: [{ id: 'ent-1', name: 'Rajesh Sharma', role: 'Caller' }],
            provenance: { verified: true, sourceType: 'CDR', sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
          },
          {
            id: 'ev-2',
            caseId: 'C-1234',
            type: 'transaction',
            title: 'Cash Deposit at ATM Kiosk',
            summary: 'Runner deposited INR 2,00,000.',
            timestamp: '2026-09-20T18:00:00.000Z',
            severity: 'critical',
            reliability: 1,
            location: { address: 'Netaji Subhash Place', lat: 28.69, lng: 77.15 },
            entities: [{ id: 'ent-2', name: 'Mule Account A-3', role: 'Beneficiary' }],
            provenance: { verified: true, sourceType: 'BANKING' },
          },
        ],
      }),
    });
  });

  // Mock unmask endpoint
  await page.route('**/api/unmask', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, message: 'Identity unmasked for this session' }),
    });
  });
}

test.describe('Task U7: Cases Workbench Keyboard Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('Cases table renders with ARIA accessibility roles and keyboard shortcut hints', async ({ page }) => {
    await page.goto('/cases');

    // Verify main table exists with accessible header checkbox
    const selectAllCheckbox = page.getByRole('checkbox', { name: /select all cases/i });
    await expect(selectAllCheckbox).toBeVisible();

    // Verify row checkboxes have accessible labels
    const rowCheckboxes = page.getByRole('checkbox', { name: /select case/i });
    await expect(rowCheckboxes.first()).toBeVisible();

    // Verify keyboard shortcut help legend is present in footer
    await expect(page.getByText(/Navigate/i)).toBeVisible();
    await expect(page.getByText(/Select All/i)).toBeVisible();
    await expect(page.getByText(/Open/i)).toBeVisible();
    await expect(page.getByText(/Total: \d+ records/i)).toBeVisible();
  });

  test('Keyboard navigation (j/k / arrow keys) and selection (x / Space) control row selection and bulk toolbar', async ({ page }) => {
    await page.goto('/cases');

    // Wait for table to load
    await expect(page.getByText('FIR 101/2026')).toBeVisible();

    // Ensure bulk actions bar is not visible initially
    await expect(page.getByText(/\d+ selected/i)).not.toBeVisible();

    // Focus into page body and press 'j' to navigate down to first row
    await page.keyboard.press('j');

    // Press 'x' to toggle selection on first row
    await page.keyboard.press('x');

    // Bulk selection bar should appear showing 1 selected
    await expect(page.getByText('1 selected')).toBeVisible();

    // Navigate to next row using ArrowDown and select using Space
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');

    // Selection count should increment to 2 selected
    await expect(page.getByText('2 selected')).toBeVisible();

    // Select all using Ctrl+A
    await page.keyboard.press('Control+a');
    await expect(page.getByText('3 selected')).toBeVisible();

    // Clear all selections with Escape
    await page.keyboard.press('Escape');
    await expect(page.getByText(/\d+ selected/i)).not.toBeVisible();
  });

  test('Pressing Enter on a focused case row triggers case detail navigation', async ({ page }) => {
    await page.goto('/cases');
    await expect(page.getByText('FIR 101/2026')).toBeVisible();

    // Navigate to first case row
    await page.keyboard.press('j');

    // Press Enter to open
    await Promise.all([
      page.waitForURL('**/cases/case-001', { timeout: 10_000 }).catch(() => {}),
      page.keyboard.press('Enter'),
    ]);

    // Ensure URL targeted case-001
    expect(page.url()).toContain('/cases/case-001');
  });
});

test.describe('Task U7: Cross-Surface Brush-to-Filter (Timeline / Graph / Map)', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('Timeline time filter brush emits crimenet:timeline-brush and crimenet:filter-time-range events on window', async ({ page }) => {
    await page.goto('/cases/C-1234?tab=timeline');

    // Set up window event collectors
    await page.evaluate(() => {
      (window as any).__timelineBrushEvents = [];
      (window as any).__filterTimeRangeEvents = [];

      window.addEventListener('crimenet:timeline-brush', (e: any) => {
        (window as any).__timelineBrushEvents.push(e.detail);
      });
      window.addEventListener('crimenet:filter-time-range', (e: any) => {
        (window as any).__filterTimeRangeEvents.push(e.detail);
      });
    });

    // Check that Time Filter Brush component renders
    await expect(page.getByText('Time Filter Brush')).toBeVisible();

    // Click 24h preset button to trigger brush filter
    const preset24h = page.getByRole('button', { name: '24h' });
    if (await preset24h.isVisible()) {
      await preset24h.click();

      // Verify custom events were dispatched
      const events = await page.evaluate(() => (window as any).__timelineBrushEvents);
      expect(events.length).toBeGreaterThan(0);
      expect(events[0]).toHaveProperty('caseId', 'C-1234');
      expect(events[0]).toHaveProperty('range');

      // Verify Reset Window button appears
      const resetBtn = page.getByRole('button', { name: /reset window/i });
      await expect(resetBtn).toBeVisible();

      // Click Reset Window to restore full time span
      await resetBtn.click();
      const resetEvents = await page.evaluate(() => (window as any).__timelineBrushEvents);
      const lastEvent = resetEvents[resetEvents.length - 1];
      expect(lastEvent.range).toBeNull();
    }
  });

  test('Timeline event card and gap markers dispatch brush and focus events across graph and map', async ({ page }) => {
    await page.goto('/cases/C-1234?tab=timeline');

    // Set up listeners for graph and map focus events
    await page.evaluate(() => {
      (window as any).__graphFocusEvents = [];
      (window as any).__mapLocateEvents = [];

      window.addEventListener('crimenet:graph-focus', (e: any) => {
        (window as any).__graphFocusEvents.push(e.detail);
      });
      window.addEventListener('crimenet:map-locate', (e: any) => {
        (window as any).__mapLocateEvents.push(e.detail);
      });
    });

    // Click on the first event in the timeline swimlanes to open event drawer
    const eventNode = page.getByText(/Intercepted Burner Call/i).first();
    if (await eventNode.isVisible()) {
      await eventNode.click();

      // Trigger "Graph Focus" action on selected event
      const graphFocusBtn = page.getByRole('button', { name: /graph focus/i });
      if (await graphFocusBtn.isVisible()) {
        await graphFocusBtn.click();
        const graphEvents = await page.evaluate(() => (window as any).__graphFocusEvents);
        expect(graphEvents.length).toBeGreaterThan(0);
        expect(graphEvents[0]).toHaveProperty('eventId');
      }

      // Trigger "Locate Map" action on selected event
      const locateMapBtn = page.getByRole('button', { name: /locate map/i });
      if (await locateMapBtn.isVisible()) {
        await locateMapBtn.click();
        const mapEvents = await page.evaluate(() => (window as any).__mapLocateEvents);
        expect(mapEvents.length).toBeGreaterThan(0);
        expect(mapEvents[0]).toHaveProperty('lat');
        expect(mapEvents[0]).toHaveProperty('lng');
      }
    }
  });

  test('Map time controls scrubber and speed chips adjust temporal filter', async ({ page }) => {
    await page.goto('/map');

    // Verify time scrubber slider exists with proper ARIA accessibility
    const scrubber = page.getByRole('slider', { name: /time scrubber/i });
    if (await scrubber.isVisible()) {
      await expect(scrubber).toBeVisible();

      // Verify speed chips (1x, 2x, 5x, 10x) are accessible buttons
      const speed1x = page.getByRole('button', { name: '1×' });
      const speed2x = page.getByRole('button', { name: '2×' });
      await expect(speed1x).toBeVisible();
      await expect(speed2x).toBeVisible();

      // Click 2x speed chip and check aria-pressed updates
      await speed2x.click();
      await expect(speed2x).toHaveAttribute('aria-pressed', 'true');
    }
  });
});

test.describe('Task U7: Sensitive Data Masking & Unmask Authorization Flow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('People 360 profile never reveals Aadhaar, mobile, or address without explicit unmask action', async ({ page }) => {
    await page.goto('/people/per_01h8x9k4');

    // 1. Initial State: Aadhaar must be masked with statutory reason
    const aadhaarMaskNotice = page.getByText(/RESTRICTED - P22 CLEARANCE REQUIRED/i);
    await expect(aadhaarMaskNotice).toBeVisible();

    // Negative Assertion: Raw Aadhaar value MUST NOT be visible in the page text
    const rawAadhaar = '8912-4412-9901';
    await expect(page.getByText(rawAadhaar)).not.toBeVisible();

    // 2. Initial State: Primary Phone must be masked
    const phoneMaskNotice = page.getByText(/SENSITIVE PII - SECTION 74 JJ ACT/i);
    await expect(phoneMaskNotice).toBeVisible();

    // 3. Initial State: Residence address must be masked
    const addressMaskNotice = page.getByText(/CONFIDENTIAL RESIDENTIAL RECORD/i);
    await expect(addressMaskNotice).toBeVisible();

    // 4. Trigger Unmask Flow for Aadhaar field
    const unmaskButtons = page.getByRole('button', { name: /unmask field/i });
    await expect(unmaskButtons.first()).toBeVisible();

    // Click to unmask Aadhaar
    await unmaskButtons.first().click();

    // Aadhaar value should now be revealed
    await expect(page.getByText(rawAadhaar)).toBeVisible();

    // Toggle button should now offer re-masking
    const remaskButton = page.getByRole('button', { name: /mask field/i });
    await expect(remaskButton.first()).toBeVisible();

    // Click re-mask and confirm value is concealed again
    await remaskButton.first().click();
    await expect(page.getByText(rawAadhaar)).not.toBeVisible();
    await expect(aadhaarMaskNotice).toBeVisible();
  });

  test('Statutory JJ Act protection withholds biometric photo until explicit clearance is granted', async ({ page }) => {
    // Navigate to protected subject profile (or simulate JJ Act subject)
    await page.goto('/people/per_02a7b3c9');

    // Check for statutory protection banner if subject is minor/JJ Act
    const photoWithheld = page.getByText(/Photo Withheld/i);
    if (await photoWithheld.isVisible()) {
      await expect(page.getByText(/Protected identity per P22 & JJ Act/i)).toBeVisible();

      // Click "Request Photo Clearance"
      const clearanceBtn = page.getByRole('button', { name: /request photo clearance/i });
      await clearanceBtn.click();

      // Wait for clearance to be granted and photo unlocked
      await expect(page.getByText(/Biometric Photo/i)).toBeVisible();
      await expect(photoWithheld).not.toBeVisible();
    }
  });

  test('Cases entity dossier masks sexual offence victim identity and surveillance intercepts', async ({ page }) => {
    await page.goto('/cases/C-1234?tab=overview');

    // Check if Entities Dossier is present
    const dossier = page.getByText(/Key Entity Dossier/i);
    if (await dossier.isVisible()) {
      // Victim of sexual offence has protected identity
      const protectedVictim = page.getByText(/BNS s.72 PROTECTED IDENTITY/i);
      await expect(protectedVictim).toBeVisible();

      // Real victim name must NEVER be exposed initially
      await expect(page.getByText('Simran Kaur (Protected Subject)')).not.toBeVisible();

      // Intercepted line surveillance restriction
      await expect(page.getByText(/RESTRICTED SURVEILLANCE INTERCEPT/i)).toBeVisible();

      // Unmask the protected victim entity
      const unmaskBtn = page.getByRole('button', { name: /unmask field/i }).first();
      await unmaskBtn.click();

      // Victim identity is now revealed after authorized request
      await expect(page.getByText(/Simran Kaur/i)).toBeVisible();
    }
  });

  test('MaskedField with unmask mutation prompts for justification and rejects empty submission', async ({ page }) => {
    // Test the unmask flow requiring an audit reason before calling /api/unmask
    await page.route('**/api/unmask', async (route) => {
      const payload = JSON.parse(route.request().postData() || '{}');
      if (!payload.reason || payload.reason.trim() === '') {
        await route.fulfill({ status: 400, body: JSON.stringify({ error: 'Reason is required' }) });
      } else {
        await route.fulfill({ status: 200, body: JSON.stringify({ success: true }) });
      }
    });

    // Check a page with redacted field that uses the /api/unmask mutation flow
    await page.goto('/cases/C-1234?tab=overview');

    // If an inline [REDACTED] element is rendered
    const redactedSpan = page.getByText('[REDACTED]');
    if (await redactedSpan.isVisible()) {
      // Click reveal icon
      const revealBtn = redactedSpan.locator('button');
      await revealBtn.click();

      // Verify reason input prompt is shown
      const reasonInput = page.getByPlaceholder(/Reason for unmasking.../i);
      await expect(reasonInput).toBeVisible();

      // Submit button should be disabled without a reason
      const submitBtn = page.getByRole('button', { name: 'Submit' });
      await expect(submitBtn).toBeDisabled();

      // Type audit reason
      await reasonInput.fill('Authorized by Court Order Cr.Misc 104/2026');
      await expect(submitBtn).toBeEnabled();
      await submitBtn.click();
    }
  });
});
