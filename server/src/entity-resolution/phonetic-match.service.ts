// Use a simple Metaphone implementation. 
// Standard metaphone lib exports a single function.
import { metaphone } from 'metaphone';

/**
 * Returns true if the phonetic representations (Metaphone) of the two names match.
 */
export function isPhoneticMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  return metaphone(a) === metaphone(b);
}
