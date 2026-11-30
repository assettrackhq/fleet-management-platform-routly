-- Partial unique and lookup indexes Prisma cannot express. Keep the matching model comments in schema.prisma in sync.
CREATE UNIQUE INDEX "analysis_profile_kind_system_key"
  ON "analysis_profile" ("kind") WHERE "scope" = 'SYSTEM';
CREATE UNIQUE INDEX "sensor_mapping_system_tracker_type_key"
  ON "sensor_mapping" ("tracker_type") WHERE "organization_id" IS NULL;
CREATE INDEX "activity_open_idx"
  ON "activity" ("vehicle_id", "kind") WHERE "ended_at" IS NULL;

CREATE INDEX "vehicle_live_idx" ON "vehicle" ("organization_id", "name", "id") WHERE "archived_at" IS NULL;
CREATE INDEX "driver_live_idx" ON "driver" ("organization_id", "name", "id") WHERE "archived_at" IS NULL;
CREATE INDEX "user_live_idx" ON "user" ("organization_id", "name", "id") WHERE "archived_at" IS NULL;
CREATE UNIQUE INDEX "webhook_delivery_event_key" ON "webhook_delivery" ("subscription_id", "event_id")
  WHERE "event_id" IS NOT NULL;
CREATE UNIQUE INDEX "webhook_delivery_activity_key" ON "webhook_delivery" ("subscription_id", "activity_id")
  WHERE "activity_id" IS NOT NULL;

CREATE INDEX "alert_event_idx" ON "alert" ("event_id") WHERE "event_id" IS NOT NULL;
CREATE INDEX "notification_event_idx" ON "notification" ("event_id") WHERE "event_id" IS NOT NULL;
