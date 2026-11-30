-- PostgreSQL initialization script for Routly
-- This runs automatically when the container is first created
--
-- NOTE: The actual schema is managed by Prisma migrations.
-- This script only creates extensions needed by Prisma.

-- Query statistics for the metrics exporter. The library is loaded by the
-- `command:` in docker-compose; this is the half that has to run inside the
-- database. Both are needed, and neither works alone.
--
-- This script runs only when the data directory is empty, so a database that
-- already exists does not get the extension from here. On one of those, once:
--   docker compose exec postgres psql -U routly -d routly \
--     -c 'CREATE EXTENSION IF NOT EXISTS pg_stat_statements'
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- `uuid-ossp` and `pg_trgm` were created here for years and nothing ever used
-- them: the schema generates no UUIDs in the database and no index anywhere
-- uses `gin_trgm_ops`. Add them back in the same breath as the first query
-- that needs one.

-- The database schema will be created by running:
-- npx prisma migrate deploy
--
-- See deployment documentation for full setup instructions.
