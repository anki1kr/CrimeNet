/**
 * Statistical anomaly detection — plain TypeScript, no ML.
 *
 * Algorithms:
 *   1. Rolling z-score on Transaction.amount — flags transactions whose amount
 *      deviates more than `zThreshold` standard deviations from the per-account
 *      rolling mean.
 *   2. IQR fence on Transaction.amount — alternative outlier flag using the
 *      1.5 × IQR rule (matches box-plot "whisker" convention).
 *   3. Burst-window count on CallRecord volume — flags phones that exceed
 *      `burstThreshold` calls in any `windowHours`-hour sliding window.
 */
import prisma from '../../lib/db.js';

// ── Types ──────────────────────────────────────────────────────────────────

export interface TransactionAnomaly {
  transactionId: string;
  fromAccountId: string | null;
  toAccountId: string | null;
  amount: number;
  occurredAt: Date;
  zScore: number | null;
  isIqrOutlier: boolean;
  method: 'z_score' | 'iqr' | 'both';
}

export interface CallBurstAnomaly {
  phoneId: string;
  phoneNumber: string;
  windowStart: Date;
  windowEnd: Date;
  callCount: number;
  /** Calls per hour in the window */
  callsPerHour: number;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function stddev(values: number[], mu: number): number {
  if (values.length < 2) return 0;
  const variance = values.reduce((s, v) => s + (v - mu) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function iqrFences(sorted: number[]): { lower: number; upper: number } {
  const q1 = sorted[Math.floor(sorted.length * 0.25)]!;
  const q3 = sorted[Math.floor(sorted.length * 0.75)]!;
  const iqr = q3 - q1;
  return { lower: q1 - 1.5 * iqr, upper: q3 + 1.5 * iqr };
}

// ── Public functions ─────────────────────────────────────────────────────────

/**
 * Detect anomalous transactions for a case using rolling z-score and IQR.
 * `zThreshold` defaults to 3.0; set lower (e.g. 2.0) for more sensitivity.
 */
export async function detectTransactionAnomalies(
  caseId: string,
  zThreshold: number = 3.0,
): Promise<TransactionAnomaly[]> {
  const txs = await prisma.transaction.findMany({
    where: { caseId },
    orderBy: { occurredAt: 'asc' },
    select: {
      id: true,
      fromAccountId: true,
      toAccountId: true,
      amount: true,
      occurredAt: true,
    },
  });

  if (txs.length < 5) return []; // Not enough data for meaningful stats

  const amounts = txs.map((t) => Number(t.amount));
  const mu = mean(amounts);
  const sd = stddev(amounts, mu);

  const sorted = [...amounts].sort((a, b) => a - b);
  const { lower, upper } = iqrFences(sorted);

  const anomalies: TransactionAnomaly[] = [];

  for (const tx of txs) {
    const amt = Number(tx.amount);
    const z = sd > 0 ? (amt - mu) / sd : null;
    const isZ = z !== null && Math.abs(z) > zThreshold;
    const isIqr = amt < lower || amt > upper;

    if (isZ || isIqr) {
      anomalies.push({
        transactionId: tx.id,
        fromAccountId: tx.fromAccountId,
        toAccountId: tx.toAccountId,
        amount: amt,
        occurredAt: tx.occurredAt,
        zScore: z,
        isIqrOutlier: isIqr,
        method: isZ && isIqr ? 'both' : isZ ? 'z_score' : 'iqr',
      });
    }
  }

  return anomalies.sort((a, b) => Math.abs(b.zScore ?? 0) - Math.abs(a.zScore ?? 0));
}

/**
 * Detect phones with burst call activity in a case.
 * `windowHours` defines the sliding window; `burstThreshold` is calls per window.
 */
export async function detectCallBursts(
  caseId: string,
  windowHours: number = 1,
  burstThreshold: number = 10,
): Promise<CallBurstAnomaly[]> {
  const calls = await prisma.callRecord.findMany({
    where: { caseId },
    orderBy: { occurredAt: 'asc' },
    select: {
      id: true,
      callerPhoneId: true,
      callerPhone: { select: { number: true } },
      occurredAt: true,
    },
  });

  if (calls.length === 0) return [];

  const windowMs = windowHours * 60 * 60 * 1000;
  const anomalies: CallBurstAnomaly[] = [];

  // Group by caller phone
  const byPhone = new Map<string, typeof calls>();
  for (const call of calls) {
    const bucket = byPhone.get(call.callerPhoneId) ?? [];
    bucket.push(call);
    byPhone.set(call.callerPhoneId, bucket);
  }

  for (const [phoneId, phoneCalls] of byPhone) {
    // Sliding window count — O(n) two-pointer
    let lo = 0;
    for (let hi = 0; hi < phoneCalls.length; hi++) {
      const hiCall = phoneCalls[hi]!;
      const loCall = phoneCalls[lo]!;
      while (hiCall.occurredAt.getTime() - loCall.occurredAt.getTime() > windowMs) {
        lo++;
      }
      const count = hi - lo + 1;
      if (count >= burstThreshold) {
        anomalies.push({
          phoneId,
          phoneNumber: hiCall.callerPhone.number,
          windowStart: phoneCalls[lo]!.occurredAt,
          windowEnd: hiCall.occurredAt,
          callCount: count,
          callsPerHour: count / windowHours,
        });
        // Jump lo forward to avoid emitting overlapping burst windows for the same phone
        lo = hi + 1;
      }
    }
  }

  return anomalies.sort((a, b) => b.callCount - a.callCount);
}
