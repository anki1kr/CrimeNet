import { readRunner, type CypherRunner } from '../cypher-runner.js';
import { streamPeople, withCaseProjection } from './case-projection.js';

export type CentralityAlgorithm = 'degree' | 'betweenness' | 'eigenvector' | 'pagerank';

export interface CentralityResult {
  personId: string;
  fullName: string | null;
  score: number;
  algorithm: CentralityAlgorithm;
  degreeScore: number;
  betweennessScore: number;
}

/** PageRank, degree and betweenness of the people of one case, highest PageRank first. */
export async function getCaseCentrality(caseId: string, run: CypherRunner = readRunner): Promise<CentralityResult[]> {
  return withCaseProjection(caseId, run, async (graphName) => {
    const pageRank = await streamPeople(run, 'gds.pageRank.stream', 'score', graphName);
    const degree = await streamPeople(run, 'gds.degree.stream', 'score', graphName);
    const betweenness = await streamPeople(run, 'gds.betweenness.stream', 'score', graphName);
    const byPerson = (rows: Record<string, unknown>[]) =>
      new Map(rows.map((row) => [row.personId as string, row.value as number]));
    const degrees = byPerson(degree);
    const between = byPerson(betweenness);

    return pageRank
      .map((row) => ({
        personId: row.personId as string,
        fullName: (row.fullName ?? null) as string | null,
        score: row.value as number,
        algorithm: 'pagerank' as const,
        degreeScore: degrees.get(row.personId as string) ?? 0,
        betweennessScore: between.get(row.personId as string) ?? 0,
      }))
      .sort((a, b) => b.score - a.score || a.personId.localeCompare(b.personId));
  });
}
