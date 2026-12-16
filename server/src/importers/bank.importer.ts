// Bank statement row normaliser.
// A bank statement describes ONE account holder; counterparties are raw strings.
import type { NormalisedTxRow, ColumnMapping, ImportProfileDef } from './types.js';
import { parseIndianDate } from './normalise-date.js';
import { parseIndianAmount, parseDrCrDirection } from './normalise-amount.js';
import { extractCounterparty, hashRow } from './normalise-misc.js';
import { applyMapping } from './header.js';
import Decimal from 'decimal.js';

function mapMode(raw: string | undefined): NormalisedTxRow['mode'] {
  if (!raw) return 'OTHER';
  const s = raw.trim().toUpperCase();
  if (s.includes('UPI')) return 'UPI';
  if (s.includes('IMPS')) return 'IMPS';
  if (s.includes('NEFT')) return 'NEFT';
  if (s.includes('RTGS')) return 'RTGS';
  if (s.includes('ATM') || s.includes('CASH')) return 'ATM';
  if (s.includes('CHQ') || s.includes('CHEQUE') || s.includes('CTS')) return 'CHEQUE';
  if (s.includes('CARD') || s.includes('POS')) return 'CARD';
  return 'OTHER';
}

// An amount cell. Banks print "0.00" or "-" in the column that does not apply.
function readCell(raw: string): Decimal | null | 'invalid' {
  if (raw.trim() === '' || raw.trim() === '-') return null;
  const value = parseIndianAmount(raw);
  if (!value || value.isNaN()) return 'invalid';
  return value.isZero() ? null : value;
}

export async function* normaliseBankRows(
  rows: AsyncIterable<Record<string, string>>,
  mapping: ColumnMapping,
  profile: ImportProfileDef | null,
  options: { dateFormats?: string[] } = {},
): AsyncIterable<{ row: NormalisedTxRow; rowNumber: number } | { error: string; rawRow: Record<string, string>; rowNumber: number }> {
  let rowNumber = 0;

  for await (const rawRow of rows) {
    rowNumber++;
    const warnings: string[] = [];
    const mapped = applyMapping(rawRow, mapping);

    // Parse date
    const dateRaw = mapped['date'] ?? '';
    const parsed = parseIndianDate(
      dateRaw,
      profile?.dateFormat ? [profile.dateFormat] : options.dateFormats,
    );
    if (!parsed) {
      yield { error: 'Invalid date: ' + dateRaw, rawRow, rowNumber };
      continue;
    }
    if (parsed.ambiguous) warnings.push('Date format ambiguous: ' + parsed.localStr);

    // Parse amount: prefer explicit withdrawal/deposit columns, fall back to combined
    const withdrawalRaw = mapped['withdrawal'] ?? '';
    const depositRaw = mapped['deposit'] ?? '';
    const drCrRaw = mapped['drCr'] ?? '';

    const withdrawal = readCell(withdrawalRaw);
    const deposit = readCell(depositRaw);
    const cells = `(withdrawal=${withdrawalRaw} deposit=${depositRaw})`;
    if (withdrawal === 'invalid' || deposit === 'invalid') {
      yield { error: 'Cannot parse amount: ' + cells, rawRow, rowNumber };
      continue;
    }
    if (withdrawal && deposit) {
      yield { error: 'Both withdrawal and deposit hold an amount: ' + cells, rawRow, rowNumber };
      continue;
    }
    const amount = withdrawal ?? deposit;
    if (!amount) {
      yield { error: 'No amount in the row: ' + cells, rawRow, rowNumber };
      continue;
    }
    let direction: 'DEBIT' | 'CREDIT' = deposit ? 'CREDIT' : 'DEBIT';

    // Override direction from Dr/Cr column if present
    const drCrDir = parseDrCrDirection(drCrRaw);
    if (drCrDir) direction = drCrDir;

    // Balance
    const balanceRaw = mapped['balance'] ?? '';
    const balanceAfter = balanceRaw ? parseIndianAmount(balanceRaw) : null;

    // Narration and counterparty extraction
    const narration = mapped['narration'] ?? null;
    const counterInfo = narration ? extractCounterparty(narration) : null;
    const mode = mapMode(mapped['mode'] ?? counterInfo?.mode);

    yield {
      row: {
        direction,
        amount: amount.abs(),
        occurredAtUtc: parsed.utc,
        occurredAtLocal: parsed.localStr,
        balanceAfter: balanceAfter ?? null,
        narration,
        referenceNo: mapped['referenceNo'] ?? counterInfo?.upiRef ?? counterInfo?.neftRef ?? null,
        mode,
        counterpartyRaw: mapped['counterpartyName'] ?? null,
        counterpartyAccount: mapped['counterpartyAccount'] ?? null,
        counterpartyIfsc: mapped['counterpartyIfsc'] ?? null,
        rawRowHash: hashRow(rawRow),
        warnings,
      },
      rowNumber,
    };
  }
}
