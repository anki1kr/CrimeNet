import { readRunner, type CypherRunner } from '../cypher-runner.js';
import { streamPeople, withCaseProjection } from './case-projection.js';

export interface CommunityMember {
  personId: string;
  fullName: string | null;
  communityId: number;
}

/** Louvain communities among the people of one case. */
export async function getCaseCommunities(caseId: string, run: CypherRunner = readRunner): Promise<CommunityMember[]> {
  return withCaseProjection(caseId, run, async (graphName) => {
    const rows = await streamPeople(run, 'gds.louvain.stream', 'communityId', graphName);
    return rows
      .map((row) => ({
        personId: row.personId as string,
        fullName: (row.fullName ?? null) as string | null,
        communityId: row.value as number,
      }))
      .sort((a, b) => a.communityId - b.communityId || a.personId.localeCompare(b.personId));
  });
}
