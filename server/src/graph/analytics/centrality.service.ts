import neo4jDriver from '../neo4j.client.js';
import neo4j from 'neo4j-driver';

export type CentralityAlgorithm = 'degree' | 'betweenness' | 'eigenvector' | 'pagerank';

export interface CentralityResult {
  personId: string;
  fullName: string | null;
  score: number;
  algorithm: CentralityAlgorithm;
  degreeScore: number;
  betweennessScore: number;
}

export async function getCaseCentrality(caseId: string): Promise<CentralityResult[]> {
  const session = neo4jDriver.session({ defaultAccessMode: neo4j.session.READ });

  try {
    const res = await session.run(
      `
      MATCH (p1:Person)-[:OWNS]->(:Phone)-[:CALLED {caseId: $caseId}]-(:Phone)<-[:OWNS]-(p2:Person)
      WITH p1 AS s, p2 AS t, 1.0 AS w
      
      UNION ALL
      
      MATCH (p1:Person)-[:OWNS]->(:BankAccount)-[:TRANSACTS {caseId: $caseId}]-(:BankAccount)<-[:OWNS]-(p2:Person)
      WITH p1 AS s, p2 AS t, 1.0 AS w
      
      UNION ALL
      
      MATCH (s:Person)-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]->(t:Person)
      WHERE r.caseId = $caseId
      WITH s, t, 1.0 AS w
      }
      WITH gds.graph.project(
        'case-centrality-' + $caseId + '-' + timestamp(),
        s,
        t,
        { sourceNodeLabels: labels(s), targetNodeLabels: labels(t) }
      ) AS g
      
      CALL gds.pageRank.stream(g)
      YIELD nodeId, score AS prScore
      WITH g, nodeId, prScore, gds.util.asNode(nodeId) AS n
      
      CALL gds.degree.stream(g)
      YIELD nodeId AS dNodeId, score AS degScore
      WITH g, nodeId, prScore, n, degScore WHERE nodeId = dNodeId
      
      CALL gds.betweenness.stream(g)
      YIELD nodeId AS bNodeId, score AS betScore
      WITH g, nodeId, prScore, n, degScore, betScore WHERE nodeId = bNodeId
      
      WITH g, nodeId, prScore, n, degScore, betScore
      
      // We must explicitly drop the graph inside the query if we projected it with an aggregation
      CALL gds.graph.drop(g, false) YIELD graphName
      
      RETURN n.id AS personId, n.fullName AS fullName, prScore AS score, degScore, betScore
      ORDER BY score DESC
      `,
      { caseId }
    );

    return res.records.map((rec) => ({
      personId: rec.get('personId') as string,
      fullName: rec.get('fullName') as string | null,
      score: rec.get('score') as number,
      algorithm: 'pagerank' as const,
      degreeScore: rec.get('degScore') as number,
      betweennessScore: rec.get('betScore') as number,
    }));
  } finally {
    await session.close();
  }
}
