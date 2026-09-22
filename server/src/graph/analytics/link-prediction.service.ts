import neo4jDriver from '../neo4j.client.js';
import neo4j from 'neo4j-driver';

export interface LinkPrediction {
  node1Id: string;
  node1Name: string | null;
  node2Id: string;
  node2Name: string | null;
  commonNeighbors: number;
  jaccardScore: number;
  adamicAdarScore: number;
}

export async function predictLinks(caseId: string, topK: number = 10): Promise<LinkPrediction[]> {
  const session = neo4jDriver.session({ defaultAccessMode: neo4j.session.READ });
  
  try {
    const res = await session.run(
      `
      MATCH (p1:Person)-[:INVOLVED_IN {caseId: $caseId}]->(:Case)
      MATCH (p2:Person)-[:INVOLVED_IN {caseId: $caseId}]->(:Case)
      WHERE p1.id < p2.id
      AND NOT (p1)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(p2)

      // Find common neighbors
      MATCH (p1)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(n:Person)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(p2)
      
      WITH p1, p2, collect(DISTINCT n) as commonNeighbors, count(DISTINCT n) as cnCount
      WHERE cnCount > 0
      
      // Calculate degrees for Jaccard and Adamic-Adar
      MATCH (p1)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(n1:Person)
      WITH p1, p2, commonNeighbors, cnCount, count(DISTINCT n1) as d1
      
      MATCH (p2)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(n2:Person)
      WITH p1, p2, commonNeighbors, cnCount, d1, count(DISTINCT n2) as d2
      
      // Jaccard: |Intersection| / |Union| = cnCount / (d1 + d2 - cnCount)
      WITH p1, p2, commonNeighbors, cnCount, (1.0 * cnCount) / (d1 + d2 - cnCount) AS jaccard
      
      // Adamic-Adar: sum(1/log(degree(v))) for v in common neighbors
      UNWIND commonNeighbors as cn
      MATCH (cn)-[:CO_OCCURRED_WITH|ASSOCIATED_WITH {caseId: $caseId}]-(cnn:Person)
      WITH p1, p2, cnCount, jaccard, cn, count(DISTINCT cnn) as cnDegree
      WITH p1, p2, cnCount, jaccard, sum(CASE WHEN cnDegree > 1 THEN 1.0 / log(cnDegree) ELSE 0.0 END) as adamicAdar
      
      RETURN p1.id AS node1Id, p1.fullName AS node1Name,
             p2.id AS node2Id, p2.fullName AS node2Name,
             cnCount, jaccard, adamicAdar
      ORDER BY cnCount DESC, jaccard DESC
      LIMIT $topK
      `,
      { caseId, topK }
    );

    return res.records.map((rec) => ({
      node1Id: rec.get('node1Id') as string,
      node1Name: rec.get('node1Name') as string | null,
      node2Id: rec.get('node2Id') as string,
      node2Name: rec.get('node2Name') as string | null,
      commonNeighbors: (rec.get('cnCount') as any).toNumber ? (rec.get('cnCount') as any).toNumber() : Number(rec.get('cnCount')),
      jaccardScore: rec.get('jaccard') as number,
      adamicAdarScore: rec.get('adamicAdar') as number,
    }));
  } finally {
    await session.close();
  }
}
