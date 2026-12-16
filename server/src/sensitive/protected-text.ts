/**
 * Takes a protected person (BNS s.72, JJ Act s.74) out of free text: generated answers, quoted
 * passages, saved chat and case exports. The field-level response mask cannot see inside a
 * sentence. What the record holds is matched: names, aliases, each part of a name, and the
 * numbers of their phones, accounts and vehicles. A spelling that is not on record is not found.
 */
import prisma from '../lib/db.js';
import { loadCasePeople } from '../cases/case-entities.service.js';

/** Titles and name words so common that removing them on their own would gut ordinary text. */
const NOT_A_NAME = new Set([
  'shri', 'shree', 'smt', 'kumari', 'kumar', 'devi', 'singh', 'bai', 'ben', 'bhai', 'miss', 'mrs',
  'alias', 'urf', 'son', 'wife', 'daughter', 'victim', 'child', 'minor', 'unknown', 'the',
  'श्री', 'श्रीमती', 'कुमारी', 'कुमार', 'देवी', 'सिंह', 'बाई', 'उर्फ',
]);
const MIN_PART = 3;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
/** Bounded by anything that is not a letter, vowel sign or digit, in any script. */
const whole = (alternatives: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{M}\\p{N}])`, 'giu');

function namePattern(names: string[]): RegExp | null {
  const parts = names.flatMap((name) => name.split(/[\s,.()]+/));
  const terms = [...new Set([...names, ...parts])]
    .map((term) => term.trim())
    .filter((term) => term.length >= MIN_PART && !NOT_A_NAME.has(term.toLowerCase()))
    // Longest first, so that a full name is replaced once and not part by part.
    .sort((a, b) => b.length - a.length);
  if (terms.length === 0) return null;
  return whole(terms.map((term) => term.split(/\s+/).map(escape).join('\\s+')).join('|'));
}

/** A number as people write it: with spaces or hyphens between any of its characters. */
const spaced = (value: string) => [...value].map(escape).join('[\\s-]?');

function numberPatterns(asset: {
  phone: { number: string } | null;
  bankAccount: { accountNumber: string } | null;
  vehicle: { plateNumber: string } | null;
}): RegExp[] {
  const found: RegExp[] = [];
  const phone = asset.phone?.number.replace(/\D/g, '').slice(-10);
  if (phone && phone.length >= 6) found.push(whole(`(?:\\+?91[\\s-]?|0)?${spaced(phone)}`));
  for (const value of [asset.bankAccount?.accountNumber, asset.vehicle?.plateNumber]) {
    const compact = value?.replace(/[\s-]/g, '');
    if (compact && compact.length >= 6) found.push(whole(spaced(compact)));
  }
  return found;
}

export type TextMask = (text: string) => string;

export async function protectedTextMask(caseId: string): Promise<TextMask> {
  const { links, protectedIds } = await loadCasePeople(caseId);
  if (protectedIds.size === 0) return (text) => text;

  const rules: Array<[RegExp, string]> = [];
  const people = new Map(links.filter((l) => protectedIds.has(l.personId)).map((l) => [l.personId, l.person]));
  [...people.values()].forEach((person, index) => {
    const pattern = namePattern([person.fullName, ...person.aliases].filter((n): n is string => !!n));
    if (pattern) rules.push([pattern, `[Protected person ${index + 1}]`]);
  });

  const assets = await prisma.ownership.findMany({
    where: { personId: { in: [...protectedIds] } },
    select: {
      phone: { select: { number: true } },
      bankAccount: { select: { accountNumber: true } },
      vehicle: { select: { plateNumber: true } },
    },
  });
  for (const pattern of assets.flatMap(numberPatterns)) rules.push([pattern, '[Protected number]']);

  return (text) => rules.reduce((out, [pattern, label]) => out.replace(pattern, label), text);
}

/** Every string in a plain response body. Dates and other class instances are left as they are. */
export function maskDeep<T>(value: T, mask: TextMask): T {
  if (typeof value === 'string') return mask(value) as T;
  if (Array.isArray(value)) return value.map((item) => maskDeep(item, mask)) as T;
  if (value === null || typeof value !== 'object') return value;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, maskDeep(field, mask)])) as T;
}

export async function maskForCase<T>(caseId: string, value: T): Promise<T> {
  return maskDeep(value, await protectedTextMask(caseId));
}
