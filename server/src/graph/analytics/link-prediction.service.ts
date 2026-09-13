/**
 * Link-prediction analytics — common-neighbors, Jaccard, Adamic-Adar via GDS.
 *
 * Returns the top-K most likely future links for a given Person,
 * useful for surfacing "probably knows" connections that haven't been
 * confirmed yet.
 *
 * Requires GDS plugin (see docker-compose.yml).
 */
import neo4jDriver from '../neo4j.client.js';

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
  const graphName = `case-link-${caseId}-${Date.now()}`;
  const session = neo4jDriver.session();

  try {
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

    // Common Neighbors — raw count
    const cnResult = await session.run(
      `CALL gds.linkprediction.commonNeighbors.stream($graphName)
       YIELD node1, node2, similarity
       RETURN gds.util.asNode(node1).id AS node1Id, gds.util.asNode(node1).fullName AS node1Name,
              gds.util.asNode(node2).id AS node2Id, gds.util.asNode(node2).fullName AS node2Name,
              similarity AS commonNeighbors
       ORDER BY commonNeighbors DESC
       LIMIT $topK`,
      { graphName, topK },
    );

    // Jaccard
    const jacResult = await session.run(
      `CALL gds.linkprediction.jaccard.stream($graphName)
       YIELD node1, node2, similarity
       RETURN gds.util.asNode(node1).id AS node1Id,
              gds.util.asNode(node2).id AS node2Id,
              similarity AS jaccardScore`,
      { graphName },
    );

    // Adamic-Adar
    const aaResult = await session.run(
      `CALL gds.linkprediction.adamicAdar.stream($graphName)
       YIELD node1, node2, similarity
       RETURN gds.util.asNode(node1).id AS node1Id,
              gds.util.asNode(node2).id AS node2Id,
              similarity AS adamicAdarScore`,
      { graphName },
    );

    // Build lookup maps by pair key
    const jacMap = new Map<string, number>();
    for (const rec of jacResult.records) {
      const key = [rec.get('node1Id'), rec.get('node2Id')].sort().join('::');
      jacMap.set(key, rec.get('jaccardScore') as number);
    }
    const aaMap = new Map<string, number>();
    for (const rec of aaResult.records) {
      const key = [rec.get('node1Id'), rec.get('node2Id')].sort().join('::');
      aaMap.set(key, rec.get('adamicAdarScore') as number);
    }

    return cnResult.records.map((rec) => {
      const n1 = rec.get('node1Id') as string;
      const n2 = rec.get('node2Id') as string;
      const key = [n1, n2].sort().join('::');
      return {
        node1Id: n1,
        node1Name: rec.get('node1Name') as string | null,
        node2Id: n2,
        node2Name: rec.get('node2Name') as string | null,
        commonNeighbors: (rec.get('commonNeighbors') as any).toNumber
          ? (rec.get('commonNeighbors') as any).toNumber()
          : Number(rec.get('commonNeighbors')),
        jaccardScore: jacMap.get(key) ?? 0,
        adamicAdarScore: aaMap.get(key) ?? 0,
      };
    });
  } finally {
    try {
      await session.run(`CALL gds.graph.drop($graphName, false)`, { graphName });
    } catch {
      // Swallow
    }
    await session.close();
  }
}
