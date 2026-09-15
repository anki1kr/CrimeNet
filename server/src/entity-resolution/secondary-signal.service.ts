/**
 * Provides secondary signal corroboration scoring for entity resolution.
 */

/**
 * Calculates a confidence bonus when a candidate match is corroborated by a secondary signal
 * (e.g., shared phone number, shared vehicle, overlapping case).
 * 
 * Reuses the corroboration bonus scaling pattern from source-reliability.service.ts.
 * 
 * @param corroboratingEdgesCount Number of independent corroborating signals.
 * @returns A bonus score to add to the base fuzzy/phonetic confidence.
 */
export function getSecondarySignalBonus(corroboratingEdgesCount: number): number {
    // Math.min(factors.corroborationCount * 0.1, 0.3) from source-reliability.service.ts
    return Math.min(corroboratingEdgesCount * 0.1, 0.3);
}
