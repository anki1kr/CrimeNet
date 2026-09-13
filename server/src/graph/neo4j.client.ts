import neo4j from 'neo4j-driver';
import type { Driver } from 'neo4j-driver';
import { env } from '../env.js';

const globalForNeo4j = globalThis as unknown as {
    neo4jDriver: Driver | undefined;
};

function createNeo4jDriver(): Driver {
    return neo4j.driver(
        env.NEO4J_URI,
        neo4j.auth.basic(env.NEO4J_USER, env.NEO4J_PASSWORD)
    );
}

const neo4jDriver = globalForNeo4j.neo4jDriver ?? createNeo4jDriver();

if (env.NODE_ENV !== "production") {
    globalForNeo4j.neo4jDriver = neo4jDriver;
}

export default neo4jDriver;
