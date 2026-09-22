// CDR row normaliser and direction-aware semantic assignment.
// Yields NormalisedCdrRow for each parseable input row.
import type { NormalisedCdrRow, ColumnMapping, ImportProfileDef } from './types.js';
import { parseIndianDate } from './normalise-date.js';
import { normalisePhone, isValidImei, isValidImsi } from './normalise-phone.js';
import { hashRow } from './normalise-misc.js';
import { applyMapping, normaliseHeader } from './header.js';

// Map raw callType strings to our enum values.
function mapCallType(
  raw: string | undefined,
  direction: 'MO' | 'MT' | 'UNKNOWN',
): NormalisedCdrRow['callType'] {
  if (!raw) {
    if (direction === 'MO') return 'VOICE_MO';
    if (direction === 'MT') return 'VOICE_MT';
    return 'OTHER';
  }
  const s = raw.trim().toUpperCase();
  if (s.includes('MOC') || s.includes('MO') || s === 'ORIG') return 'VOICE_MO';
  if (s.includes('MTC') || s.includes('MT') || s === 'TERM') return 'VOICE_MT';
  if (s.includes('SMS') && (s.includes('MO') || s.includes('ORIG'))) return 'SMS_MO';
  if (s.includes('SMS') && (s.includes('MT') || s.includes('TERM'))) return 'SMS_MT';
  if (s.includes('SMS')) return 'SMS_MO';
  if (s.includes('DATA') || s.includes('GPRS')) return 'DATA';
  return 'OTHER';
}

function mapDirection(raw: string | undefined): 'MO' | 'MT' | 'UNKNOWN' {
  if (!raw) return 'UNKNOWN';
  const s = raw.trim().toUpperCase();
  if (s === 'MO' || s === 'MOC' || s === 'O' || s === 'OUT' || s === 'ORIG') return 'MO';
  if (s === 'MT' || s === 'MTC' || s === 'I' || s === 'IN' || s === 'TERM') return 'MT';
  return 'UNKNOWN';
}

export async function* normaliseCdrRows(
  rows: AsyncIterable<Record<string, string>>,
  mapping: ColumnMapping,
  profile: ImportProfileDef | null,
  options: { dateFormats?: string[] } = {},
): AsyncIterable<{ row: NormalisedCdrRow; rowNumber: number } | { error: string; rawRow: Record<string, string>; rowNumber: number }> {
  let rowNumber = 0;

  for await (const rawRow of rows) {
    rowNumber++;
    const warnings: string[] = [];
    const mapped = applyMapping(rawRow, mapping);

    // Merge date + time columns if separate
    let datetimeRaw = mapped['callDatetime'] ?? '';
    if (!datetimeRaw && mapped['callDate']) {
      datetimeRaw = mapped['callDate'];
      if (mapped['callTime']) datetimeRaw += ' ' + mapped['callTime'];
    }

    const parsed = parseIndianDate(
      datetimeRaw,
      profile?.dateFormat ? [profile.dateFormat] : options.dateFormats,
    );
    if (!parsed) {
      yield { error: 'Invalid date: ' + datetimeRaw, rawRow, rowNumber };
      continue;
    }
    if (parsed.ambiguous) warnings.push('Date format ambiguous: ' + parsed.localStr);

    const aPartyRaw = mapped['aParty'] ?? '';
    const bPartyRaw = mapped['bParty'] ?? '';
    const aParty = normalisePhone(aPartyRaw);
    const bParty = normalisePhone(bPartyRaw);

    if (!aParty || !bParty) {
      yield { error: 'Cannot parse phone(s): a=' + aPartyRaw + ' b=' + bPartyRaw, rawRow, rowNumber };
      continue;
    }

    const direction = mapDirection(mapped['direction']);
    const callType = mapCallType(mapped['callType'], direction);

    // IMEI/IMSI belong to the TARGET (subject) subscriber.
    // MO = originating: subject is aParty; MT = terminating: subject is bParty.
    const targetMsisdn = direction === 'MT' ? bParty : aParty;
    const imeiRaw = (mapped['imei'] ?? '').trim();
    const imsiRaw = (mapped['imsi'] ?? '').trim();
    const imei = imeiRaw && isValidImei(imeiRaw) ? imeiRaw : (imeiRaw || null);
    const imsi = imsiRaw && isValidImsi(imsiRaw) ? imsiRaw : (imsiRaw || null);
    if (imeiRaw && !isValidImei(imeiRaw)) warnings.push('IMEI Luhn check failed: ' + imeiRaw);
    if (imsiRaw && !isValidImsi(imsiRaw)) warnings.push('IMSI MCC check failed: ' + imsiRaw);

    const durationRaw = mapped['duration'] ?? '';
    const durationSeconds = durationRaw ? parseInt(durationRaw, 10) : null;

    yield {
      row: {
        aParty,
        bParty,
        targetMsisdn,
        direction,
        callType,
        occurredAtUtc: parsed.utc,
        occurredAtLocal: parsed.localStr,
        durationSeconds: Number.isNaN(durationSeconds) ? null : durationSeconds,
        imei,
        imsi,
        firstCellId: mapped['firstCellId'] ?? null,
        lastCellId: mapped['lastCellId'] ?? null,
        lac: mapped['lac'] ?? null,
        roamingCircle: mapped['roamingCircle'] ?? null,
        rawRowHash: hashRow(rawRow),
        warnings,
      },
      rowNumber,
    };
  }
}
