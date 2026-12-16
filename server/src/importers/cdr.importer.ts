// CDR row normaliser and direction-aware semantic assignment.
// Yields NormalisedCdrRow for each parseable input row.
import type { NormalisedCdrRow, ColumnMapping, ImportProfileDef } from './types.js';
import { parseIndianDate, type DateOrder } from './normalise-date.js';
import { normalisePhone, isValidImei, isValidImsi } from './normalise-phone.js';
import { hashRow } from './normalise-misc.js';
import { applyMapping } from './header.js';

type Side = 'MO' | 'MT' | 'UNKNOWN';

// Which side of the call a free-text call type names. Terminating is tested first because
// "MOBILE TERMINATED" also contains "MO".
function sideOf(raw: string): Side {
  const s = raw.toUpperCase().replace(/[^A-Z]+/g, ' ');
  if (/TERM|INCOMING|MT|\bIN\b|RECEIVED/.test(s)) return 'MT';
  if (/ORIG|OUTGOING|MO|\bOUT\b|SENT/.test(s)) return 'MO';
  return 'UNKNOWN';
}

// Map raw callType strings to our enum values. SMS and data are recognised before the side,
// so that "SMS_MO" is never read as a voice call.
function mapCallType(raw: string | undefined, direction: Side): NormalisedCdrRow['callType'] {
  const s = (raw ?? '').trim().toUpperCase();
  if (s.includes('DATA') || s.includes('GPRS')) return 'DATA';
  if (s.includes('SMS')) return direction === 'MT' ? 'SMS_MT' : 'SMS_MO';
  const voice = s === '' || /VOICE|CALL/.test(s) || sideOf(s) !== 'UNKNOWN';
  if (!voice || direction === 'UNKNOWN') return 'OTHER';
  return direction === 'MT' ? 'VOICE_MT' : 'VOICE_MO';
}

// Seconds, or `mm:ss` / `hh:mm:ss`. Anything else is left empty rather than guessed.
function parseDuration(raw: string): number | null {
  const s = raw.trim();
  if (/^\d+$/.test(s)) return Number(s);
  if (!/^\d+(:[0-5]\d){1,2}$/.test(s)) return null;
  return s.split(':').reduce((total, part) => total * 60 + Number(part), 0);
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
  options: { dateFormats?: string[]; dateOrder?: DateOrder } = {},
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
      undefined,
      options.dateOrder ?? 'DMY',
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

    // The direction column wins; a call type such as "SMS_MT" also names the side.
    const stated = mapDirection(mapped['direction']);
    const typeSide = sideOf(mapped['callType'] ?? '');
    const direction = stated === 'UNKNOWN' ? typeSide : stated;
    // With no side stated anywhere, the calling number is taken as the subject.
    const callType = mapCallType(mapped['callType'], typeSide === 'UNKNOWN' ? direction : typeSide);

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
    const durationSeconds = parseDuration(durationRaw);
    if (durationRaw && durationSeconds === null) warnings.push('Duration not understood: ' + durationRaw);

    yield {
      row: {
        aParty,
        bParty,
        targetMsisdn,
        direction,
        callType,
        occurredAtUtc: parsed.utc,
        occurredAtLocal: parsed.localStr,
        durationSeconds,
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
