-- PostgreSQL can clear just the optional reference in a compound FK.
-- Prisma cannot express SET NULL (column), and clearing organization_id is forbidden.
ALTER TABLE "activity" DROP CONSTRAINT "activity_organization_id_driver_id_fkey";
ALTER TABLE "activity" ADD CONSTRAINT "activity_organization_id_driver_id_fkey"
  FOREIGN KEY ("organization_id", "driver_id") REFERENCES "driver" ("organization_id", "id")
  ON DELETE SET NULL ("driver_id") ON UPDATE CASCADE;
