# Task U6 Plan: Security and Audit Center

## 1. Server Endpoints
- [ ] `GET /api/audit/stats`: Chain integrity, events per hour sparkline, denied vs allowed, alerts by severity, top cases, top actors, break-glass and tripwire counters.
- [ ] `GET /api/audit/tail` (SSE endpoint): Live-tail mode for the Audit Explorer.
- [ ] `GET /api/audit/explorer`: Extended from `GET /api/audit` to support filtering by actor, outcome, resource, IP, request ID, time range.
- [ ] `GET /api/audit/activities`: Data for timeline swimlanes, hour x weekday heatmap.
- [ ] `GET /api/ledger`: Fix the crash by correcting the response shape / Prisma queries.

## 2. Client Components (`client/features/security/components/`)
- [ ] `overview/chain-integrity-card.tsx`
- [ ] `overview/security-stats.tsx`
- [ ] `explorer/audit-explorer.tsx` (Virtualised table with SSE, detail drawer, export)
- [ ] `activities/activity-views.tsx` (Swimlanes, heatmap, case access ledger)
- [ ] `alerts/insider-inbox.tsx` (X3 integration)
- [ ] `approvals/approvals-inbox.tsx` (X1 integration with SLA countdowns)
- [ ] `review/random-review-queue.tsx` (X3 integration)
- [ ] `ledger/ledger-explorer.tsx`

## 3. Pages (`client/app/(protected)/admin/audit-log/page.tsx` -> `security/page.tsx` or similar)
- [ ] Integrate all tabs (Overview, Explorer, Activity, Alerts, Approvals, Review Queue, Ledger).
- [ ] Enforce RBAC in UI (Auditor vs Supervisor vs Inspector).

## 4. Tests
- [ ] RTL/Playwright tests for scoping, verification, approvals, live-tail reconnect.
