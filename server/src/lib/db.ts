import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { env } from "../env.js";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
    const pool = new Pool({
        connectionString: env.DATABASE_URL,
        max: env.DB_POOL_MAX,
        ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
    });

    const adapter = new PrismaPg(pool);

    return new PrismaClient({ 
        adapter, 
        log: process.env.NODE_ENV === 'production' ? ['error'] : ['query', 'info', 'warn', 'error'] 
    });
}

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}

export default prisma;