// Header normalisation and profile matching.
import type { ImportProfileDef, ProfileMatchResult, ColumnMapping } from './types.js';

// Normalise a raw column header: lowercase, strip punctuation/spaces.
export function normaliseHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Load built-in profiles from JSON files (call once at startup or lazily).
let _builtinProfiles: ImportProfileDef[] | null = null;

export async function loadBuiltinProfiles(): Promise<ImportProfileDef[]> {
  if (_builtinProfiles) return _builtinProfiles;
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  _builtinProfiles = [
    require('./profiles/generic-cdr.profile.json') as ImportProfileDef,
    require('./profiles/generic-bank.profile.json') as ImportProfileDef,
  ];
  return _builtinProfiles;
}

// Score how well a set of headers match a profile's fingerprint.
export function scoreProfile(
  normHeaders: string[],
  profile: ImportProfileDef,
): number {
  const headerSet = new Set(normHeaders);
  const matches = profile.fingerprint.filter((f) => headerSet.has(f)).length;
  return profile.fingerprint.length === 0 ? 0 : matches / profile.fingerprint.length;
}

// Suggest a mapping from normalised headers to logical fields using
// the profile's headerMap (and any extra aliases from the raw headers).
export function suggestMapping(
  normHeaders: string[],
  profile: ImportProfileDef,
): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const norm of normHeaders) {
    const logical = (profile.headerMap as Record<string, string>)[norm];
    if (logical) {
      (mapping as Record<string, string>)[logical] = norm;
    }
  }
  return mapping;
}

// AUTO_MATCH_THRESHOLD: fraction of fingerprint tokens that must match.
const AUTO_MATCH_THRESHOLD = 0.35;

export async function matchProfile(
  rawHeaders: string[],
  extraProfiles: ImportProfileDef[] = [],
): Promise<ProfileMatchResult> {
  const builtins = await loadBuiltinProfiles();
  const allProfiles = [...builtins, ...extraProfiles];
  const normHeaders = rawHeaders.map(normaliseHeader);

  let bestScore = 0;
  let bestProfile: ImportProfileDef | null = null;

  for (const profile of allProfiles) {
    const score = scoreProfile(normHeaders, profile);
    if (score > bestScore) {
      bestScore = score;
      bestProfile = profile;
    }
  }

  const matched = bestScore >= AUTO_MATCH_THRESHOLD && bestProfile !== null;
  // A file can carry none of the telling headings and still have columns that can be told apart.
  const suggestedMapping = bestProfile
    ? suggestMapping(normHeaders, bestProfile)
    : allProfiles
        .map((profile) => suggestMapping(normHeaders, profile))
        .reduce((best, next) => (Object.keys(next).length > Object.keys(best).length ? next : best), {} as ColumnMapping);

  return {
    matched,
    profile: matched ? bestProfile : null,
    score: bestScore,
    needsMapping: !matched,
    suggestedMapping,
    detectedHeaders: normHeaders,
  };
}

// Apply a mapping to a raw row (normalised header -> value).
export function applyMapping(
  rawRow: Record<string, string>,
  mapping: ColumnMapping,
): Record<string, string> {
  const norm = Object.fromEntries(
    Object.entries(rawRow).map(([k, v]) => [normaliseHeader(k), v]),
  );
  const result: Record<string, string> = {};
  for (const [logical, normKey] of Object.entries(mapping)) {
    if (normKey && norm[normKey] !== undefined) {
      result[logical] = norm[normKey];
    }
  }
  return result;
}
