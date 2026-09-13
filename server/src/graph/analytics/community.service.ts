/**
 * Community detection — Louvain algorithm via GDS.
 *
 * Requires GDS plugin (see docker-compose.yml).
 * Returns each Person grouped by their detected community ID.
 */
import neo4jDriver from '../neo4j.client.js';

export interface CommunityMember {
  personId: string;
  fullName: string | null;
  communityId: number;
}

export async function getCaseCommunities(caseId: string): Promise<CommunityMember[]> {
  const graphName = `case-community-${caseId}-${Date.now()}`;
  const session = neo4jDriver.session();

  try {
    await session.run(
      `CALL gds.graph.project.cypher(
         $graphName,
         'MATCH (p:Person) RETURN id(p) AS id, labels(p) AS labels',
         'MATCH (a:Person)-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]-(b:Person)
          WHERE r.caseId = $caseId
          RETURN id(a) AS source, id(b) AS target, 1.0 AS weight',
         { parameters: { caseId: $caseId } }
       )`,
      { graphName, caseId },
    );

    const result = await session.run(
      `CALL gds.louvain.stream($graphName, { relationshipWeightProperty: 'weight' })
       YIELD nodeId, communityId
       WITH gds.util.asNode(nodeId) AS node, communityId
       WHERE node:Person
       RETURN node.id AS personId, node.fullName AS fullName, communityId
       ORDER BY communityId ASC, personId ASC`,
      { graphName },
    );

    return result.records.map((rec) => ({
      personId: rec.get('personId') as string,
      fullName: rec.get('fullName') as string | null,
      communityId: (rec.get('communityId') as any).toNumber
        ? (rec.get('communityId') as any).toNumber()
        : Number(rec.get('communityId')),
    }));
  } finally {
    try {
      await session.run(`CALL gds.graph.drop($graphName, false)`, { graphName });
    } catch {
      // Swallow
    }
    await session.close();
  }
}
