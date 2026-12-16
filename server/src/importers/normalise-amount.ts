// Indian amount normalisation.
// Handles: lakh grouping (1,25,000.00), currency symbols (₹),
// parentheses negatives, Dr/Cr suffixes.
// Uses decimal.js -- never parseFloat.
import Decimal from 'decimal.js';

// Configure Decimal for financial precision.
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_EVEN });

export function parseIndianAmount(raw: string): Decimal | null {
  if (!raw || raw.trim() === '') return null;
  let s = raw.trim();

  // Determine sign
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  // Dr suffix = debit (positive amount; direction handled separately)
  // Cr suffix = credit (positive amount; direction handled separately)
  // We don't flip sign here — callers handle direction.
  s = s.replace(/\s*(Dr|CR|Cr|DR)\s*$/i, '').trim();

  // Strip currency symbols
  s = s.replace(/[₹$€£¥]/g, '').trim();

  // Strip lakh/crore grouping commas (Indian format: 1,00,000 or 1,25,000.00)
  // Also handles standard thousands: 125,000.00
  s = s.replace(/,/g, '');

  // Must be a valid number now
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;

  try {
    const d = new Decimal(s);
    return negative ? d.negated() : d;
  } catch {
    return null;
  }
}

// Which way the money went: a Dr/Cr flag, a word, or a suffix on the amount.
export function parseDrCrDirection(raw: string): 'DEBIT' | 'CREDIT' | null {
  const s = raw.trim().toUpperCase().replace(/\.$/, '');
  if (/(^|[\d\s)])(DR|D|DB|DEBIT|WDL|WITHDRAWAL)$/.test(s)) return 'DEBIT';
  if (/(^|[\d\s)])(CR|C|CREDIT|DEP|DEPOSIT)$/.test(s)) return 'CREDIT';
  return null;
}
