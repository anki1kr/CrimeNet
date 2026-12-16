// Phone number normalisation for Indian CDR/bank data.
// Uses libphonenumber-js with default region IN.
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';

const DEFAULT_REGION = 'IN' as const;

// IMEI Luhn check (15-digit).
export function isValidImei(imei: string): boolean {
  if (!/^\d{14,15}$/.test(imei)) return false;
  const digits = imei.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < digits.length - 1; i++) {
    let d = digits[i]!;
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d!;
  }
  return (sum + digits[digits.length - 1]!) % 10 === 0;
}

// IMSI validation: Indian MCC 404 or 405 (15 digits).
export function isValidImsi(imsi: string): boolean {
  if (!/^\d{15}$/.test(imsi)) return false;
  return imsi.startsWith('404') || imsi.startsWith('405');
}

// Normalise phone number to E.164.
// Returns null if unparseable; returns "SENDER:<raw>" for alphanumeric SMS senders.
export function normalisePhone(raw: string): string | null {
  if (!raw || raw.trim() === '') return null;
  const s = raw.trim();

  // Alphanumeric SMS sender IDs (e.g. "HDFCBK", "AXISBK")
  if (/^[A-Z]{2,11}$/i.test(s) && !/^\d+$/.test(s)) {
    return 'SENDER:' + s.toUpperCase();
  }

  // Strip common formatting
  let cleaned = s.replace(/[\s\-().]/g, '');

  // Indian trunk prefix: leading 0 before 10-digit number
  if (/^0\d{10}$/.test(cleaned)) {
    cleaned = '+91' + cleaned.slice(1);
  }
  // Indian country code without +
  if (/^91\d{10}$/.test(cleaned)) {
    cleaned = '+' + cleaned;
  }

  try {
    const parsed = parsePhoneNumber(cleaned, DEFAULT_REGION);
    if (parsed && isValidPhoneNumber(cleaned, DEFAULT_REGION)) {
      return parsed.format('E.164');
    }
  } catch {
    // fall through
  }

  // A number written with its country code but without the +. A short one is not: adding a +
  // turned a mistyped Indian number into some other country's.
  if (cleaned.replace(/^\+/, '').length <= 10 && !cleaned.startsWith('+')) return null;
  try {
    const withPlus = '+' + cleaned.replace(/^\+/, '');
    const parsed = parsePhoneNumber(withPlus, DEFAULT_REGION);
    if (parsed && parsed.isValid()) {
      return parsed.format('E.164');
    }
  } catch {
    // fall through
  }

  return null;
}
