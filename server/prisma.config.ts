// Prisma CLI configuration. Settings come from the raw settings layer (same `.env` load order
// as the server) without full validation, so `prisma generate` works before `.env` exists.
import { defineConfig } from "@prisma/config";
import { readEnvVar } from "./src/config/raw-env.js";

const databaseUrl = readEnvVar("DATABASE_URL");

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
    // @ts-expect-error - Prisma config types may lack directUrl in this version
    directUrl: readEnvVar("DIRECT_URL") ?? databaseUrl,
  },
});
