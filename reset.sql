DROP TABLE IF EXISTS "cell_tower" CASCADE;
ALTER TABLE "call_record" DROP COLUMN IF EXISTS "firstCellTowerId";
ALTER TABLE "call_record" DROP COLUMN IF EXISTS "lastCellTowerId";
DELETE FROM _prisma_migrations WHERE migration_name LIKE '%cdr_relations%';
