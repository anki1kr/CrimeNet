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

    let amount: Decimal | null = null;
    let direction: 'DEBIT' | 'CREDIT' = 'DEBIT';

    if (withdrawalRaw && withdrawalRaw.trim() !== '') {
      amount = parseIndianAmount(withdrawalRaw);
      direction = 'DEBIT';
    } else if (depositRaw && depositRaw.trim() !== '') {
      amount = parseIndianAmount(depositRaw);
      direction = 'CREDIT';
    }

    // Override direction from Dr/Cr column if present
    const drCrDir = parseDrCrDirection(drCrRaw);
    if (drCrDir) direction = drCrDir;

    if (!amount || amount.isNaN()) {
      yield { error: 'Cannot parse amount (withdrawal=' + withdrawalRaw + ' deposit=' + depositRaw + ')', rawRow, rowNumber };
      continue;
    }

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
        amount: direction === 'DEBIT' ? amount.abs() : amount.abs(),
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
