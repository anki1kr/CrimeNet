import { logger } from '../../utils/logger.js';
import neo4jDriver from '../neo4j.client.js';

const constraints = [
  'CREATE CONSTRAINT person_id_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE',
  'CREATE CONSTRAINT phone_number_unique IF NOT EXISTS FOR (p:Phone) REQUIRE p.number IS UNIQUE',
  'CREATE CONSTRAINT vehicle_platenumber_unique IF NOT EXISTS FOR (v:Vehicle) REQUIRE v.plateNumber IS UNIQUE',
  'CREATE CONSTRAINT bankaccount_accountnumber_unique IF NOT EXISTS FOR (b:BankAccount) REQUIRE b.accountNumber IS UNIQUE',
  'CREATE CONSTRAINT case_id_unique IF NOT EXISTS FOR (c:Case) REQUIRE c.id IS UNIQUE',
];

async function applyConstraints() {
  logger.info('Applying Neo4j constraints...');
  const session = neo4jDriver.session();
  try {
    for (const query of constraints) {
      await session.run(query);
      logger.info(`Executed: ${query}`);
    }
    logger.info('Successfully applied all Neo4j constraints.');
  } catch (error) {
    logger.error(error, 'Error applying Neo4j constraints:');
    process.exit(1);
  } finally {
    await session.close();
    await neo4jDriver.close();
  }
}

// Only run automatically if executed directly via `bun run ...`
if (import.meta.url === import.meta.resolve('./apply-constraints.ts')) {
  applyConstraints();
}

