/**
 * In-memory GDS graph of the person-to-person ties of one case: calls between their phones,
 * transfers between their accounts, co-occurrence and association. It exists for the length
 * of one computation and is dropped afterwards.
 */
import { randomUUID } from 'node:crypto';
import { personInCase, relInCase } from '../case-scope.js';
import { queryRows, type CypherRunner } from '../cypher-runner.js';
import { decoyIds } from '../../dlp/tripwire-scope.js';

const PROJECT = `
  MATCH (a:Person)
  WHERE ${personInCase('a')} AND NOT a.id IN $decoys
  CALL (a) {
    MATCH (a)-[:OWNS]->(:Phone)-[r:CALLED]-(:Phone)<-[:OWNS]-(b:Person) WHERE ${relInCase('r')} RETURN b
    UNION
    MATCH (a)-[:OWNS]->(:BankAccount)-[r:TRANSACTS|TRANSFERRED_TO]-(:BankAccount)<-[:OWNS]-(b:Person)
    WHERE ${relInCase('r')} RETURN b
    UNION
    MATCH (a)-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]-(b:Person) WHERE ${relInCase('r')} RETURN b
  }
  WITH a, b
  WHERE a.id < b.id AND ${personInCase('b')} AND NOT b.id IN $decoys
  WITH gds.graph.project($graphName, a, b, {}, { undirectedRelationshipTypes: ['*'] }) AS g
  RETURN g.nodeCount AS nodeCount
`;

/**
 * Projects the case, hands the graph's name to `work` and drops the graph.
 * Returns an empty list when the case has no tie to analyse.
 */
export async function withCaseProjection<T>(
  caseId: string,
  run: CypherRunner,
  work: (graphName: string) => Promise<T[]>,
): Promise<T[]> {
  const graphName = `case-${caseId}-${randomUUID()}`;
  try {
    const [projected] = await queryRows(run, PROJECT, { caseId, graphName, decoys: await decoyIds('PERSON') });
    if (!projected?.nodeCount) return [];
    return await work(graphName);
  } finally {
    await run('CALL gds.graph.drop($graphName, false) YIELD graphName RETURN graphName', { graphName });
  }
}

/** One `gds.*.stream` result joined to the person it scores. */
export function streamPeople(run: CypherRunner, procedure: string, value: string, graphName: string) {
  return queryRows(
    run,
    `CALL ${procedure}($graphName) YIELD nodeId, ${value}
     WITH gds.util.asNode(nodeId) AS person, ${value}
     RETURN person.id AS personId, person.fullName AS fullName, ${value} AS value`,
    { graphName },
  );
}
