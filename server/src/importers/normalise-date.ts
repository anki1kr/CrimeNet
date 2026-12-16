// Date normalisation for Indian tabular data.
// Uses luxon for explicit format parsing in Asia/Kolkata.
import { DateTime } from 'luxon';

const IST = 'Asia/Kolkata';

// Common date formats found in Indian CDR/bank files (in priority order).
export const INDIAN_DATE_FORMATS = [
  'dd/MM/yyyy HH:mm:ss',
  'dd-MM-yyyy HH:mm:ss',
  'dd/MM/yyyy HH:mm',
  'dd-MM-yyyy HH:mm',
  'dd/MM/yyyy',
  'dd-MM-yyyy',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd HH:mm',
  'yyyy-MM-dd',
  'MM/dd/yyyy HH:mm:ss',   // US format (low priority)
  'MM/dd/yyyy',
];

export interface ParsedDate {
  utc: Date;
  localStr: string;   // original source string preserved for audit
  ambiguous: boolean; // true when dd and MM are both ≤12 and we cannot confirm order
  formatUsed: string;
}

// Detect if the raw strings in a column contain any day > 12,
// which proves the format is DD/MM (not MM/DD).
export function inferDayFirstFromSample(samples: string[]): boolean | null {
  for (const s of samples) {
    const parts = s.split(/[/\-]/);
    if (parts.length >= 2) {
      const first = parseInt(parts[0] ?? '', 10);
      if (first > 12) return true;   // definitely DD first
      const second = parseInt(parts[1] ?? '', 10);
      if (second > 12) return false; // definitely MM first
    }
  }
  return null; // cannot determine
}

export type DateOrder = 'DMY' | 'MDY';

/**
 * One order for a whole column. Deciding row by row read 04/05 as 4 May and 04/15 as 15 April in
 * the same file. Day first unless the column can only be month first.
 */
export function columnDateOrder(samples: string[]): DateOrder {
  let dayFirst = false;
  let monthFirst = false;
  for (const sample of samples) {
    const [, a, b] = /^\s*(\d{1,2})[/-](\d{1,2})[/-]/.exec(sample) ?? [];
    if (Number(a) > 12) dayFirst = true;
    if (Number(b) > 12) monthFirst = true;
  }
  return monthFirst && !dayFirst ? 'MDY' : 'DMY';
}

export function parseIndianDate(
  raw: string,
  formatHints: string[] = [],
  timezone: string = IST,
  order?: DateOrder,
): ParsedDate | null {
  if (!raw || raw.trim() === '') return null;
  const trimmed = raw.trim();
  const excluded = order === 'DMY' ? 'MM' : order === 'MDY' ? 'dd' : null;
  const formats = [...formatHints, ...INDIAN_DATE_FORMATS].filter((f) => !excluded || !f.startsWith(excluded));

  for (const fmt of formats) {
    const dt = DateTime.fromFormat(trimmed, fmt, { zone: timezone });
    if (dt.isValid) {
      // Check ambiguity: if both day and month parts are ≤ 12 and format is
      // ambiguous (no explicit hint from data), mark it.
      const ambiguous = isAmbiguousFormat(trimmed, fmt);
      return {
        utc: dt.toUTC().toJSDate(),
        localStr: trimmed,
        ambiguous,
        formatUsed: fmt,
      };
    }
  }
  return null;
}

function isAmbiguousFormat(raw: string, fmt: string): boolean {
  // Only ambiguous if format starts with dd or MM (not yyyy)
  if (!fmt.startsWith('dd') && !fmt.startsWith('MM')) return false;
  const parts = raw.split(/[/\- :]/);
  if (parts.length < 2) return false;
  const a = parseInt(parts[0] ?? '', 10);
  const b = parseInt(parts[1] ?? '', 10);
  // Ambiguous if both ≤ 12 (could be either DD/MM or MM/DD)
  return a <= 12 && b <= 12;
}
