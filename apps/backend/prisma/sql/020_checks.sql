-- CHECK constraints. Keep the matching model comments in schema.prisma in sync.
ALTER TABLE "analysis_profile" ADD CONSTRAINT "analysis_profile_scope_target_check" CHECK (
  CASE "scope"
    WHEN 'SYSTEM' THEN "organization_id" IS NULL AND "group_id" IS NULL AND "vehicle_id" IS NULL
    WHEN 'ORGANIZATION' THEN "organization_id" IS NOT NULL AND "group_id" IS NULL AND "vehicle_id" IS NULL
    WHEN 'GROUP' THEN "group_id" IS NOT NULL AND "vehicle_id" IS NULL
    WHEN 'VEHICLE' THEN "vehicle_id" IS NOT NULL
  END
);

ALTER TABLE "custom_field_definition" ADD CONSTRAINT "custom_field_definition_key_slug"
  CHECK ("key" ~ '^[a-z][a-z0-9_]{0,39}$');
ALTER TABLE "vehicle"
  ADD CONSTRAINT "vehicle_gross_weight_kg_positive" CHECK ("gross_weight_kg" > 0),
  ADD CONSTRAINT "vehicle_length_mm_positive" CHECK ("length_mm" > 0),
  ADD CONSTRAINT "vehicle_width_mm_positive" CHECK ("width_mm" > 0),
  ADD CONSTRAINT "vehicle_height_mm_positive" CHECK ("height_mm" > 0);
ALTER TABLE "driver_assignment"
  ADD CONSTRAINT "driver_assignment_bounds_check" CHECK ("ended_at" IS NULL OR "ended_at" >= "began_at"),
  ADD CONSTRAINT "driver_assignment_no_overlap_per_vehicle"
    EXCLUDE USING gist ("vehicle_id" WITH =, tstzrange("began_at", "ended_at") WITH &&),
  ADD CONSTRAINT "driver_assignment_no_overlap_per_driver"
    EXCLUDE USING gist ("driver_id" WITH =, tstzrange("began_at", "ended_at") WITH &&);
ALTER TABLE "activity" ADD CONSTRAINT "activity_bounds_check"
  CHECK ("ended_at" IS NULL OR "ended_at" >= "began_at");
ALTER TABLE "event" ADD CONSTRAINT "event_bounds_check"
  CHECK ("end_timestamp" IS NULL OR "end_timestamp" >= "timestamp");
ALTER TABLE "alert" ADD CONSTRAINT "alert_source_check"
  CHECK (("event_id" IS NOT NULL) <> ("activity_id" IS NOT NULL));
ALTER TABLE "webhook_delivery" ADD CONSTRAINT "webhook_delivery_source_check"
  CHECK (("event_id" IS NOT NULL) <> ("activity_id" IS NOT NULL));
ALTER TABLE "device" ADD CONSTRAINT "device_has_owner"
  CHECK ("partner_id" IS NOT NULL OR "organization_id" IS NOT NULL);
ALTER TABLE "device_assignment"
  ADD CONSTRAINT "device_assignment_bounds" CHECK ("ended_at" IS NULL OR "ended_at" >= "began_at"),
  ADD CONSTRAINT "device_assignment_no_overlap_per_device"
    EXCLUDE USING gist ("device_id" WITH =, tstzrange("began_at", "ended_at") WITH &&),
  ADD CONSTRAINT "device_assignment_no_overlap_per_vehicle"
    EXCLUDE USING gist ("vehicle_id" WITH =, tstzrange("began_at", "ended_at") WITH &&);
