/**
 * Cypher Generator Service for Natural Language Query.
 *
 * Uses @langchain/openai to convert a natural-language question into a Neo4j
 * Cypher query. We use LangChain.js here because it's already a dependency for
 * Pinecone and provides the ChatOpenAI client cleanly configured.
 *
 * It uses the `narrative-vector.service.ts` output as RAG context to supply
 * specific entity names and context to the LLM.
 */
import { ChatOpenAI } from '@langchain/openai';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import neo4jDriver from '../graph/neo4j.client.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { env } from '../env.js';

// The graph schema provided to the LLM for query generation
export const GRAPH_SCHEMA = `
Nodes:
- Person { id: String, fullName: String, aliases: String[], status: String }
- Phone { id: String, number: String }
- BankAccount { id: String, number: String }
- Vehicle { id: String }

Edges:
- (Phone)-[:CALLED { caseId, occurredAt, durationSeconds, confidenceScore }]->(Phone)
- (BankAccount)-[:TRANSFERRED_TO { caseId, amount, occurredAt, confidenceScore }]->(BankAccount)
- (Person)-[:CO_OCCURRED_WITH { caseId, locationId, occurredAt }]->(Person)
- (Person)-[:ASSOCIATED_WITH { associationType, createdAt }]->(Person)
- (Person)-[:OWNS { assetType, createdAt }]->(Phone | BankAccount | Vehicle)
`;

export const CYPHER_PROMPT = `
You are a Neo4j Cypher expert assisting an investigator.
Convert the user's natural language question into a valid Cypher query based on the schema below.

SCHEMA:
{schema}

RAG CONTEXT (from case files, use this to resolve exact names or details):
{context}

RULES:
1. ONLY return the raw Cypher query text. No markdown blocks, no explanations.
2. Use case-insensitive matching for names where possible (e.g., toLower(p.fullName) CONTAINS 'rahul').
3. Limit the results to 50 using LIMIT 50.
4. Ensure the query is read-only (MATCH and RETURN only). Never generate write clauses (CREATE, MERGE, SET, DELETE).

QUESTION: {question}
`;

export interface NlQueryResponse {
  cypher: string;
  results: Record<string, unknown>[];
  ragContext: string[];
}

export async function executeNeo4jCypher(cypher: string): Promise<Record<string, unknown>[]> {
  const session = neo4jDriver.session();
  let results: Record<string, unknown>[] = [];
  
  try {
    const res = await session.run(cypher);
    results = res.records.map((rec) => {
      const row: Record<string, unknown> = {};
      rec.keys.forEach((key) => {
        let val = rec.get(key);
        // Clean up Neo4j Integer types to standard JS numbers
        if (val && typeof val === 'object' && typeof val.toNumber === 'function') {
          val = val.toNumber();
        } else if (val && val.properties) {
           val = val.properties; // Extract properties if it's a Node object
        }
        row[key as string] = val;
      });
      return row;
    });
  } finally {
    await session.close();
  }
  return results;
}

export async function executeNlQuery(caseId: string, question: string): Promise<NlQueryResponse> {
  // 1. Gather RAG context from Pinecone
  const ragResults = await searchCaseNarrative(caseId, question, 5);
  const ragContextText = ragResults.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n');

  // 2. Generate Cypher query via LangChain
  const llm = new ChatOpenAI({
    openAIApiKey: env.OPENAI_API_KEY,
    modelName: 'gpt-4o-mini',
    temperature: 0,
  });

  const prompt = PromptTemplate.fromTemplate(CYPHER_PROMPT);
  const chain = prompt.pipe(llm).pipe(new StringOutputParser());

  let cypher = await chain.invoke({
    schema: GRAPH_SCHEMA,
    context: ragContextText || 'No relevant unstructured text found.',
    question,
  });

  // Clean up any markdown blocks if the LLM leaked them despite instructions
  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();

  // 3. Execute against Neo4j
  let results: Record<string, unknown>[] = [];
  try {
    results = await executeNeo4jCypher(cypher);
  } catch (error) {
    console.error('[cypher-generator] Failed to execute Cypher:', error, '\nQuery was:', cypher);
    throw new Error('Failed to execute generated Cypher query. The question may be too complex or ambiguously worded.');
  }

  return {
    cypher,
    results,
    ragContext: ragResults.map(r => r.text),
  };
}
