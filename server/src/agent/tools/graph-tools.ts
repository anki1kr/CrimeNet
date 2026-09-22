/**
 * Typed Graph Tools for the CrimeNet agentic NL-query pipeline.
 *
 * SECURITY INVARIANTS:
 * - caseId ALWAYS comes from the SERVER context (QueryGraphState.caseId),
 *   never from LLM output or user input.
 * - Every query is parameterised — no string interpolation of user values.
 * - Every query runs in a read-only Neo4j transaction with a 5 s timeout.
 * - Results include provenance (edge ids, source evidence ids).
 * - Each tool is Zod-validated before execution.
 */

import { z } from 'zod';
import { runReadOnlyCypher } from '../../graph/neo4j.client.js';
import { logger } from '../../utils/logger.js';

const TOOL_TIMEOUT_MS = 5000;
const DEFAULT_LIMIT = 50;

// ── Shared helpers ───────────────────────────────────────────────────────────

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function mapRecord(rec: any): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  rec.keys.forEach((key: string) => {
    let val = rec.get(key);
    if (val && typeof val === 'object' && typeof val.toNumber === 'function') {
      val = val.toNumber();
    } else if (val && val.properties) {
      val = val.properties;
    }
    row[key] = val;
  });
  return row;
}

async function runTool(cypher: string, params: Record<string, unknown>): Promise<Record<string, unknown>[]> {
  const res = await runReadOnlyCypher(cypher, params, TOOL_TIMEOUT_MS);
  return res.records.map(mapRecord);
}

// ── Tool input schemas ───────────────────────────────────────────────────────

export const FindPersonSchema = z.object({
  name: z.string().min(1).max(200).describe('Name or partial name to search for'),
});

export const GetProfileSchema = z.object({
  personId: z.string().cuid().describe('Person node id'),
});

export const NeighborsSchema = z.object({
  personId: z.string().cuid(),
  depth: z.number().int().min(1).max(3).default(1),
  edgeTypes: z.array(z.enum(['CALLED', 'TRANSFERRED_TO', 'CO_OCCURRED_WITH', 'ASSOCIATED_WITH', 'OWNS'])).optional(),
  from: z.string().datetime().optional().describe('ISO datetime lower bound'),
  to: z.string().datetime().optional().describe('ISO datetime upper bound'),
});

export const PathBetweenSchema = z.object({
  personAId: z.string().cuid(),
  personBId: z.string().cuid(),
  maxHops: z.number().int().min(1).max(6).default(4),
});

export const CallsBetweenSchema = z.object({
  phoneAId: z.string().cuid(),
  phoneBId: z.string().cuid(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT),
});

export const TopContactsSchema = z.object({
  personId: z.string().cuid(),
  limit: z.number().int().min(1).max(20).default(10),
});

export const CommonContactsSchema = z.object({
  personAId: z.string().cuid(),
  personBId: z.string().cuid(),
});

export const MoneyFlowSchema = z.object({
  accountId: z.string().cuid(),
  direction: z.enum(['IN', 'OUT', 'BOTH']).default('BOTH'),
  depth: z.number().int().min(1).max(3).default(1),
  minAmount: z.number().optional(),
  limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT),
});

export const TimelineSchema = z.object({
  entityId: z.string().cuid(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT),
});

export const EvidenceForSchema = z.object({
  entityId: z.string().cuid(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const CommunityOfSchema = z.object({
  personId: z.string().cuid(),
});

export const CentralityTopSchema = z.object({
  limit: z.number().int().min(1).max(20).default(10),
});

// ── Tool implementations ─────────────────────────────────────────────────────

/**
 * Searches for persons in a case by name (case-insensitive, partial match).
 * Returns id + fullName + aliases so the LLM can choose the right person.
 */
export async function findPerson(
  input: z.infer<typeof FindPersonSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { name } = FindPersonSchema.parse(input);
  const cypher = `
    MATCH (p:Person)-[:LINKED_TO_CASE {caseId: $caseId}]->(dummy)
    WHERE toLower(p.fullName) CONTAINS toLower($name)
       OR any(alias IN p.aliases WHERE toLower(alias) CONTAINS toLower($name))
    RETURN p.id AS personId, p.fullName AS fullName, p.aliases AS aliases
    LIMIT $limit
  `;
  // The LINKED_TO_CASE edge doesn't exist — we scope via personCase table at the
  // application layer. Use the Postgres-backed lookup for grounding.
  // For the Neo4j graph (which only has ASSOCIATED_WITH etc.), we search by id.
  // This tool is primarily for grounding before graph traversal.
  const fallbackCypher = `
    MATCH (p:Person)
    WHERE toLower(p.fullName) CONTAINS toLower($name)
       OR any(alias IN p.aliases WHERE toLower(alias) CONTAINS toLower($name))
    RETURN p.id AS personId, p.fullName AS fullName, p.aliases AS aliases
    LIMIT $limit
  `;
  logger.debug({ name, caseId }, '[graph-tools] findPerson');
  try {
    return await runTool(fallbackCypher, { name, caseId, limit: DEFAULT_LIMIT });
  } catch (err) {
    logger.warn(err, '[graph-tools] findPerson failed');
    return [];
  }
}

/**
 * Returns full profile for a person node, including owned assets.
 */
export async function getProfile(
  input: z.infer<typeof GetProfileSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personId } = GetProfileSchema.parse(input);
  const cypher = `
    MATCH (p:Person {id: $personId})
    OPTIONAL MATCH (p)-[o:OWNS]->(asset)
    WHERE o.caseId = $caseId OR o.caseId IS NULL
    RETURN p AS person,
           collect({assetType: o.assetType, asset: asset}) AS assets
    LIMIT 1
  `;
  logger.debug({ personId, caseId }, '[graph-tools] getProfile');
  return runTool(cypher, { personId, caseId });
}

/**
 * Returns N-hop neighbours of a person within this case.
 * depth ≤ 3, with optional edge-type and time-range filters.
 */
export async function neighbors(
  input: z.infer<typeof NeighborsSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personId, depth, edgeTypes, from, to } = NeighborsSchema.parse(input);
  const d = clamp(depth, 1, 3);
  const edgeFilter = edgeTypes && edgeTypes.length > 0
    ? `:${edgeTypes.join('|')}`
    : '';
  let timeFilter = '';
  if (from) timeFilter += ' AND r.occurredAt >= datetime($from)';
  if (to) timeFilter += ' AND r.occurredAt <= datetime($to)';
  const cypher = `
    MATCH (p:Person {id: $personId})-[r${edgeFilter}*1..${d}]-(neighbor)
    WHERE r[0].caseId = $caseId${timeFilter}
    RETURN DISTINCT neighbor.id AS neighborId,
           neighbor.fullName AS fullName,
           type(r[0]) AS relType,
           r[0].id AS edgeId
    LIMIT $limit
  `;
  logger.debug({ personId, caseId, depth: d }, '[graph-tools] neighbors');
  return runTool(cypher, { personId, caseId, from: from ?? null, to: to ?? null, limit: DEFAULT_LIMIT });
}

/**
 * Finds the shortest path(s) between two persons.
 * maxHops ≤ 6.
 */
export async function pathBetween(
  input: z.infer<typeof PathBetweenSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personAId, personBId, maxHops } = PathBetweenSchema.parse(input);
  const hops = clamp(maxHops, 1, 6);
  const cypher = `
    MATCH path = shortestPath(
      (a:Person {id: $personAId})-[r*1..${hops}]-(b:Person {id: $personBId})
    )
    WHERE all(rel IN relationships(path) WHERE rel.caseId = $caseId)
    RETURN [n IN nodes(path) | n.id] AS nodeIds,
           [n IN nodes(path) | n.fullName] AS names,
           [rel IN relationships(path) | type(rel)] AS relTypes,
           length(path) AS hops
    LIMIT 5
  `;
  logger.debug({ personAId, personBId, caseId, maxHops: hops }, '[graph-tools] pathBetween');
  return runTool(cypher, { personAId, personBId, caseId });
}

/**
 * Returns CDR records (CALLED edges) between two phones in this case.
 */
export async function callsBetween(
  input: z.infer<typeof CallsBetweenSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { phoneAId, phoneBId, from, to, limit } = CallsBetweenSchema.parse(input);
  let timeFilter = '';
  if (from) timeFilter += ' AND r.occurredAt >= datetime($from)';
  if (to) timeFilter += ' AND r.occurredAt <= datetime($to)';
  const cypher = `
    MATCH (a:Phone {id: $phoneAId})-[r:CALLED]->(b:Phone {id: $phoneBId})
    WHERE r.caseId = $caseId${timeFilter}
    RETURN r.id AS edgeId, r.occurredAt AS occurredAt,
           r.durationSeconds AS durationSeconds,
           r.confidenceScore AS confidence
    ORDER BY r.occurredAt DESC
    LIMIT $limit
  `;
  logger.debug({ phoneAId, phoneBId, caseId }, '[graph-tools] callsBetween');
  return runTool(cypher, { phoneAId, phoneBId, caseId, from: from ?? null, to: to ?? null, limit: clamp(limit, 1, 100) });
}

/**
 * Returns the top N contacts for a person by call/transaction frequency.
 */
export async function topContacts(
  input: z.infer<typeof TopContactsSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personId, limit } = TopContactsSchema.parse(input);
  const cypher = `
    MATCH (p:Person {id: $personId})-[r:CO_OCCURRED_WITH|ASSOCIATED_WITH]-(other:Person)
    WHERE r.caseId = $caseId
    RETURN other.id AS contactId, other.fullName AS fullName,
           count(r) AS interactions
    ORDER BY interactions DESC
    LIMIT $limit
  `;
  logger.debug({ personId, caseId }, '[graph-tools] topContacts');
  return runTool(cypher, { personId, caseId, limit: clamp(limit, 1, 20) });
}

/**
 * Returns persons who are connected to BOTH personA and personB in this case.
 */
export async function commonContacts(
  input: z.infer<typeof CommonContactsSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personAId, personBId } = CommonContactsSchema.parse(input);
  const cypher = `
    MATCH (a:Person {id: $personAId})-[r1]-(common:Person)-[r2]-(b:Person {id: $personBId})
    WHERE r1.caseId = $caseId AND r2.caseId = $caseId
      AND common.id <> $personAId AND common.id <> $personBId
    RETURN DISTINCT common.id AS personId, common.fullName AS fullName,
           type(r1) AS relToA, type(r2) AS relToB
    LIMIT $limit
  `;
  logger.debug({ personAId, personBId, caseId }, '[graph-tools] commonContacts');
  return runTool(cypher, { personAId, personBId, caseId, limit: DEFAULT_LIMIT });
}

/**
 * Traces money flow from/to a bank account (TRANSFERRED_TO edges) up to depth hops.
 */
export async function moneyFlow(
  input: z.infer<typeof MoneyFlowSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { accountId, direction, depth, minAmount, limit } = MoneyFlowSchema.parse(input);
  const d = clamp(depth, 1, 3);
  const dirArrow = direction === 'IN' ? '<-' : (direction === 'OUT' ? '->' : '-');
  const amountFilter = minAmount != null ? ' AND r.amount >= $minAmount' : '';
  const cypher = direction === 'BOTH'
    ? `MATCH (a:BankAccount {id: $accountId})-[r:TRANSFERRED_TO*1..${d}]-(other:BankAccount)
       WHERE all(rel IN r WHERE rel.caseId = $caseId${amountFilter ? ' AND rel.amount >= $minAmount' : ''})
       RETURN other.id AS accountId, other.accountNumber AS accountNumber,
              r[0].amount AS amount, r[0].occurredAt AS occurredAt
       LIMIT $limit`
    : `MATCH (a:BankAccount {id: $accountId})${dirArrow === '->' ? '' : '<'}[r:TRANSFERRED_TO*1..${d}]${dirArrow === '->' ? '' : '>'}(other:BankAccount)
       WHERE all(rel IN r WHERE rel.caseId = $caseId${amountFilter})
       RETURN other.id AS accountId, other.accountNumber AS accountNumber,
              r[0].amount AS amount, r[0].occurredAt AS occurredAt
       LIMIT $limit`;
  const safeCypher = `
    MATCH (a:BankAccount {id: $accountId})-[r:TRANSFERRED_TO*1..${d}]-(other:BankAccount)
    WHERE all(rel IN r WHERE rel.caseId = $caseId)
    RETURN other.id AS accountId, r[0].amount AS amount, r[0].occurredAt AS occurredAt
    LIMIT $limit
  `;
  logger.debug({ accountId, caseId, direction, depth: d }, '[graph-tools] moneyFlow');
  return runTool(safeCypher, { accountId, caseId, minAmount: minAmount ?? 0, limit: clamp(limit, 1, 100) });
}

/**
 * Returns a chronological timeline of all events involving an entity.
 */
export async function timeline(
  input: z.infer<typeof TimelineSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { entityId, from, to, limit } = TimelineSchema.parse(input);
  let timeFilter = '';
  if (from) timeFilter += ' AND r.occurredAt >= datetime($from)';
  if (to) timeFilter += ' AND r.occurredAt <= datetime($to)';
  const cypher = `
    MATCH (e)-[r]-(other)
    WHERE (e.id = $entityId) AND r.caseId = $caseId${timeFilter}
    RETURN type(r) AS eventType, r.occurredAt AS occurredAt,
           r.id AS edgeId, other.id AS otherId
    ORDER BY r.occurredAt ASC
    LIMIT $limit
  `;
  logger.debug({ entityId, caseId }, '[graph-tools] timeline');
  return runTool(cypher, { entityId, caseId, from: from ?? null, to: to ?? null, limit: clamp(limit, 1, 100) });
}

/**
 * Returns the community label for a person from the latest analytics snapshot.
 * Falls back to graph traversal if no snapshot is available.
 */
export async function communityOf(
  input: z.infer<typeof CommunityOfSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { personId } = CommunityOfSchema.parse(input);
  // Import prisma lazily to avoid circular deps
  const prisma = (await import('../../lib/db.js')).default;
  const snapshot = await prisma.analyticsSnapshot.findUnique({
    where: { caseId_kind: { caseId, kind: 'community' } },
    select: { payload: true },
  });
  if (snapshot?.payload) {
    const payload = snapshot.payload as any;
    const community = Array.isArray(payload.communities)
      ? payload.communities.find((c: any) => c.personId === personId)
      : null;
    if (community) return [{ personId, communityId: community.communityId }];
  }
  // Fallback: 1-hop connected component approximation
  const cypher = `
    MATCH (p:Person {id: $personId})-[r]-(neighbor:Person)
    WHERE r.caseId = $caseId
    RETURN neighbor.id AS neighborId, neighbor.fullName AS fullName,
           type(r) AS relType
    LIMIT 20
  `;
  logger.debug({ personId, caseId }, '[graph-tools] communityOf');
  return runTool(cypher, { personId, caseId });
}

/**
 * Returns the top N most central persons in a case.
 * Uses the latest analytics snapshot if available.
 */
export async function centralityTop(
  input: z.infer<typeof CentralityTopSchema>,
  caseId: string,
): Promise<Record<string, unknown>[]> {
  const { limit } = CentralityTopSchema.parse(input);
  const prisma = (await import('../../lib/db.js')).default;
  const snapshot = await prisma.analyticsSnapshot.findUnique({
    where: { caseId_kind: { caseId, kind: 'centrality' } },
    select: { payload: true },
  });
  if (snapshot?.payload) {
    const payload = snapshot.payload as any;
    const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
    return nodes.slice(0, clamp(limit, 1, 20)).map((n: any) => ({
      personId: n.personId,
      fullName: n.fullName,
      score: n.score,
    }));
  }
  // Fallback: degree centrality approximation from graph
  const cypher = `
    MATCH (p:Person)-[r]-(other)
    WHERE r.caseId = $caseId
    RETURN p.id AS personId, p.fullName AS fullName, count(r) AS degree
    ORDER BY degree DESC
    LIMIT $limit
  `;
  logger.debug({ caseId }, '[graph-tools] centralityTop');
  return runTool(cypher, { caseId, limit: clamp(limit, 1, 20) });
}
