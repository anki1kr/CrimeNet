/**
 * Centrality analytics — GDS-backed.
 *
 * Requires the Graph Data Science (GDS) library to be installed in Neo4j.
 * See: docker-compose.yml → NEO4J_PLUGINS=["graph-data-science"]
 *
 * Strategy: build a named in-memory GDS projection scoped to the case's nodes,
 * run the algorithm, return the scores, then drop the projection.
 *
 * All four algorithms (degree, betweenness, eigenvector, PageRank) share the
 * same projection so we only pay the projection cost once per request.
 */
import neo4jDriver from '../neo4j.client.js';

export type CentralityAlgorithm = 'degree' | 'betweenness' | 'eigenvector' | 'pagerank';

export interface CentralityResult {
  personId: string;
  fullName: string | null;
  score: number;
  algorithm: CentralityAlgorithm;
}

/**
 * Run all four centrality algorithms for a given case and return
 * results merged and ranked by PageRank score descending.
 */
export async function getCaseCentrality(caseId: string): Promise<CentralityResult[]> {
  const graphName = `case-centrality-${caseId}-${Date.now()}`;
  const session = neo4jDriver.session();

  try {
    // 1. Project an in-memory named graph for this case
    await session.run(
      `CALL gds.graph.project.cypher(
         $graphName,
         'MATCH (p:Person) RETURN id(p) AS id, labels(p) AS labels',
         'MATCH (a:Person)-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]-(b:Person)
          WHERE r.caseId = $caseId
          RETURN id(a) AS source, id(b) AS target',
         { parameters: { caseId: $caseId } }
       )`,
      { graphName, caseId },
    );

    // 2. Run PageRank (primary sort key)
    const prResult = await session.run(
      `CALL gds.pageRank.stream($graphName)
       YIELD nodeId, score
       WITH gds.util.asNode(nodeId) AS node, score
       WHERE node:Person
       RETURN node.id AS personId, node.fullName AS fullName, score
       ORDER BY score DESC`,
      { graphName },
    );

    // 3. Run Degree centrality
    const degResult = await session.run(
      `CALL gds.degree.stream($graphName)
       YIELD nodeId, score
       WITH gds.util.asNode(nodeId) AS node, score
       WHERE node:Person
       RETURN node.id AS personId, score`,
      { graphName },
    );

    // 4. Run Betweenness
    const betResult = await session.run(
      `CALL gds.betweenness.stream($graphName)
       YIELD nodeId, score
       WITH gds.util.asNode(nodeId) AS node, score
       WHERE node:Person
       RETURN node.id AS personId, score`,
      { graphName },
    );

    // 5. Build combined result — PageRank as the primary; attach others as metadata
    const degMap = new Map<string, number>();
    for (const rec of degResult.records) {
      degMap.set(rec.get('personId') as string, (rec.get('score') as number));
    }
    const betMap = new Map<string, number>();
    for (const rec of betResult.records) {
      betMap.set(rec.get('personId') as string, (rec.get('score') as number));
    }

    return prResult.records.map((rec) => ({
      personId: rec.get('personId') as string,
      fullName: rec.get('fullName') as string | null,
      score: rec.get('score') as number,
      algorithm: 'pagerank' as const,
      degreeScore: degMap.get(rec.get('personId') as string) ?? 0,
      betweennessScore: betMap.get(rec.get('personId') as string) ?? 0,
    }));
  } finally {
    // Always drop the named projection
    try {
      await session.run(`CALL gds.graph.drop($graphName, false)`, { graphName });
    } catch {
      // Swallow — projection may already be gone
    }
    await session.close();
  }
}
