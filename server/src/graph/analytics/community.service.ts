import neo4jDriver from '../neo4j.client.js';
import neo4j from 'neo4j-driver';

export interface CommunityMember {
  personId: string;
  fullName: string | null;
  communityId: number;
}

export async function getCaseCommunities(caseId: string): Promise<CommunityMember[]> {
  const session = neo4jDriver.session({ defaultAccessMode: neo4j.session.READ });

  try {
    const res = await session.run(
      `
      MATCH (s:Person)-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]->(t:Person)
      WHERE r.caseId = $caseId
      WITH gds.graph.project(
        'case-community-' + $caseId + '-' + timestamp(),
        s,
        t,
        { 
          sourceNodeLabels: labels(s), 
          targetNodeLabels: labels(t),
          relationshipProperties: { weight: 1.0 }
        }
      ) AS g
      
      CALL gds.louvain.stream(g, { relationshipWeightProperty: 'weight' })
      YIELD nodeId, communityId
      WITH g, nodeId, communityId, gds.util.asNode(nodeId) AS node
      WHERE node:Person
      
      WITH g, node, communityId
      CALL gds.graph.drop(g, false) YIELD graphName
      
      RETURN node.id AS personId, node.fullName AS fullName, communityId
      ORDER BY communityId ASC, personId ASC
      `,
      { caseId }
    );

    return res.records.map((rec) => ({
      personId: rec.get('personId') as string,
      fullName: rec.get('fullName') as string | null,
      communityId: (rec.get('communityId') as any).toNumber
        ? (rec.get('communityId') as any).toNumber()
        : Number(rec.get('communityId')),
    }));
  } finally {
    await session.close();
  }
}
