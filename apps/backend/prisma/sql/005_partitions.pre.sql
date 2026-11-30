-- Child partitions of event, audit_log, notification and telemetry live here.
-- Prisma introspects only `public`, so they never appear in `migrate diff`.
CREATE SCHEMA IF NOT EXISTS "part";
