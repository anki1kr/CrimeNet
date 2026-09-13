/**
 * Writes/updates a Person node in Neo4j.
 * Safe to call on every confirm — MERGE is idempotent.
 */
import neo4jDriver from '../neo4j.client.js';

export interface PersonNodeInput {
  id: string;
  fullName: string | null;
  aliases: string[];
  status: string;
  updatedAt: Date;
}

export async function syncPersonNode(person: PersonNodeInput): Promise<void> {
  const session = neo4jDriver.session();
  try {
    await session.run(
      `MERGE (p:Person {id: $id})
       SET p.fullName = $fullName,
           p.aliases  = $aliases,
           p.status   = $status,
           p.syncedAt = $syncedAt`,
      {
        id: person.id,
        fullName: person.fullName ?? '',
        aliases: person.aliases,
        status: person.status,
        syncedAt: person.updatedAt.toISOString(),
      },
    );
  } finally {
    await session.close();
  }
}
