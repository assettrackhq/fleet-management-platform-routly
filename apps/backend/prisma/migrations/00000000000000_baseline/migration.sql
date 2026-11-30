-- Extensions must precede the generated trigram indexes (`.pre.sql` files go first).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Child partitions of event, audit_log, notification and telemetry live here.
-- Prisma introspects only `public`, so they never appear in `migrate diff`.
CREATE SCHEMA IF NOT EXISTS "part";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "EventDomain" AS ENUM ('GENERAL', 'TRIPS', 'FUEL', 'ECO_DRIVING', 'MAINTENANCE', 'GEOFENCES');

-- CreateEnum
CREATE TYPE "CustomFieldEntity" AS ENUM ('VEHICLE');

-- CreateEnum
CREATE TYPE "CustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'SELECT', 'DATE');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('speeding', 'harsh', 'idle', 'geofence', 'trip', 'maintenance', 'fuel');

-- CreateEnum
CREATE TYPE "AssetClass" AS ENUM ('POWERED', 'UNPOWERED');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('CAR', 'VAN', 'TRUCK', 'BUS', 'TRAILER', 'MACHINERY', 'OTHER');

-- CreateEnum
CREATE TYPE "OwnershipStatus" AS ENUM ('OWNED', 'FINANCE_LEASE', 'OPERATING_LEASE');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'LPG', 'CNG', 'ELECTRIC', 'HYBRID', 'OTHER');

-- CreateEnum
CREATE TYPE "ExpenseType" AS ENUM ('TOLL', 'PARKING', 'FUEL', 'MEAL', 'OTHER');

-- CreateEnum
CREATE TYPE "GeofenceCategory" AS ENUM ('DEPOT', 'WAREHOUSE', 'CUSTOMER', 'WORK_SITE', 'GAS_STATION', 'SERVICE_CENTER', 'REST_AREA', 'NO_GO_ZONE', 'DANGER_ZONE', 'SCHOOL_ZONE', 'TERRITORY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "GeofenceType" AS ENUM ('POLYGON', 'CIRCLE');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ReportType" AS ENUM ('OBJECTS', 'EVENTS', 'DRIVING_SCORE', 'VIOLATIONS', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "RowGroupBy" AS ENUM ('VEHICLE', 'VEHICLE_GROUP', 'DRIVER', 'DATE');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "TriggerType" AS ENUM ('THRESHOLD', 'RANGE', 'DURATION', 'GEOFENCE', 'SENSOR_VALUE', 'SENSOR_LEAP', 'DIGITAL_INPUT', 'EXPRESSION');

-- CreateEnum
CREATE TYPE "TripType" AS ENUM ('UNCLASSIFIED', 'BUSINESS', 'PERSONAL', 'COMMUTE');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "WebhookDeliveryStatus" AS ENUM ('PENDING', 'DELIVERED', 'FAILED', 'DEADLETTER');

-- CreateEnum
CREATE TYPE "AnalysisProfileKind" AS ENUM ('TRIP', 'SCORING', 'FUEL', 'ALERTS', 'CALCULATORS');

-- CreateEnum
CREATE TYPE "AnalysisScope" AS ENUM ('SYSTEM', 'ORGANIZATION', 'GROUP', 'VEHICLE');

-- CreateEnum
CREATE TYPE "AccumulatorKind" AS ENUM ('ODOMETER', 'ENGINE_HOURS');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('USER', 'API_KEY', 'OAUTH_CLIENT');

-- CreateEnum
CREATE TYPE "RecordTargetType" AS ENUM ('REPORT_TEMPLATE', 'EVENT_TYPE', 'TRIP', 'ACTIVITY', 'EVENT', 'FUEL_EVENT', 'MAINTENANCE_RECORD', 'VEHICLE', 'DRIVER');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('report.generate', 'report.export', 'report.run');

-- CreateEnum
CREATE TYPE "TelemetryProvider" AS ENUM ('flespi', 'traccar', 'generic');

-- CreateEnum
CREATE TYPE "PartnerProvider" AS ENUM ('flespi');

-- CreateEnum
CREATE TYPE "EventActionTrigger" AS ENUM ('START', 'END', 'BOTH');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('NEW', 'ACKNOWLEDGED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('IN_APP', 'EMAIL', 'WEBHOOK', 'PUSH');

-- CreateEnum
CREATE TYPE "AlertDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "AssignmentSource" AS ENUM ('DEVICE_KEY', 'MANUAL');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('IOS', 'ANDROID', 'WEB');

-- CreateEnum
CREATE TYPE "MaintenanceRecordStatus" AS ENUM ('DETECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MaintenanceItemKind" AS ENUM ('PART', 'LABOUR');

-- CreateEnum
CREATE TYPE "MaintenanceStatus" AS ENUM ('OK', 'DUE_SOON', 'OVERDUE');

-- CreateEnum
CREATE TYPE "DeviceCommandType" AS ENUM ('ENGINE_STOP', 'ENGINE_RESUME', 'OUTPUT_ON', 'OUTPUT_OFF', 'REQUEST_POSITION', 'REBOOT', 'CUSTOM');

-- CreateEnum
CREATE TYPE "DeviceCommandStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'EXECUTED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReportRunTrigger" AS ENUM ('MANUAL', 'SCHEDULE', 'API');

-- CreateEnum
CREATE TYPE "ReportRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "ReportRunDeliveryStatus" AS ENUM ('SENT', 'FAILED');

-- CreateTable
CREATE TABLE "driver" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "license_number" TEXT,
    "license_expiry" TIMESTAMPTZ(3),
    "driver_key" TEXT,
    "i_button_id" TEXT,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL,
    "end_timestamp" TIMESTAMPTZ(3),
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "event_type_id" UUID,
    "geofence_id" UUID,
    "device_id" UUID,
    "value" DOUBLE PRECISION,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eco_score" DECIMAL(5,2),
    "eco_breakdown" JSONB,
    "dedupe_key" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "event_pkey" PRIMARY KEY ("id","timestamp")
) PARTITION BY RANGE ("timestamp");

-- CreateTable
CREATE TABLE "event_type_config" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "domain" "EventDomain" NOT NULL DEFAULT 'GENERAL',
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "trigger_type" "TriggerType" NOT NULL,
    "trigger_config" JSONB NOT NULL,
    "output_config" JSONB NOT NULL DEFAULT '{}',
    "state_mode" TEXT,
    "display_config" JSONB,
    "severity" "Severity" NOT NULL DEFAULT 'LOW',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_type_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_type_display_override" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_type_id" UUID NOT NULL,
    "display_config" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_type_display_override_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofence" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "geometry" JSONB,
    "center_lat" DOUBLE PRECISION,
    "center_lon" DOUBLE PRECISION,
    "radius" DOUBLE PRECISION,
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "alert_on_enter" BOOLEAN NOT NULL DEFAULT true,
    "alert_on_exit" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "active_days" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[],
    "active_end_time" TEXT,
    "active_start_time" TEXT,
    "alert_max_dwell" INTEGER,
    "alert_min_dwell" INTEGER,
    "apply_to_all" BOOLEAN NOT NULL DEFAULT true,
    "group_id" UUID,
    "speed_limit" INTEGER,
    "organization_id" UUID NOT NULL,
    "type" "GeofenceType" NOT NULL DEFAULT 'POLYGON',
    "category" "GeofenceCategory" NOT NULL DEFAULT 'CUSTOM',

    CONSTRAINT "geofence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofence_vehicle" (
    "organization_id" UUID NOT NULL,
    "geofence_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,

    CONSTRAINT "geofence_vehicle_pkey" PRIMARY KEY ("geofence_id","vehicle_id")
);

-- CreateTable
CREATE TABLE "geofence_group" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#6B7280',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "organization_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "geofence_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "parent_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'INFO',
    "vehicle_id" UUID,
    "event_id" TEXT,
    "event_occurred_at" TIMESTAMPTZ(3),
    "data" JSONB,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "custom_field_definition" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "entity" "CustomFieldEntity" NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" "CustomFieldType" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "options" JSONB,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "custom_field_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "partner_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_template" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "report_type" "ReportType" NOT NULL,
    "row_group_by" "RowGroupBy" NOT NULL,
    "event_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "columns" JSONB NOT NULL DEFAULT '[]',
    "default_period" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "organization_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "schedule" TEXT,
    "recipients" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "last_run_at" TIMESTAMPTZ(3),
    "last_status" TEXT,
    "last_error" TEXT,
    "created_by_id" UUID,

    CONSTRAINT "report_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_setting" (
    "organization_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "org_setting_pkey" PRIMARY KEY ("organization_id","key")
);

-- CreateTable
CREATE TABLE "system_setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "system_setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "trip_expense" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "type" "ExpenseType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "description" TEXT,
    "receipt_url" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "activity_id" UUID NOT NULL,

    CONSTRAINT "trip_expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "banned" BOOLEAN DEFAULT false,
    "ban_reason" TEXT,
    "ban_expires" TIMESTAMPTZ(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "date_format" TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
    "time_format" TEXT NOT NULL DEFAULT '24h',
    "distance_unit" TEXT NOT NULL DEFAULT 'km',
    "speed_unit" TEXT NOT NULL DEFAULT 'km/h',
    "volume_unit" TEXT NOT NULL DEFAULT 'L',
    "map_style" TEXT NOT NULL DEFAULT 'auto',
    "map_zoom" INTEGER NOT NULL DEFAULT 12,
    "kpi_layout" JSONB,
    "fleet_columns" JSONB,
    "table_columns" JSONB,
    "page_layouts" JSONB,
    "show_traffic" BOOLEAN NOT NULL DEFAULT false,
    "cluster_markers" BOOLEAN NOT NULL DEFAULT true,
    "email_digest" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preference" (
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "in_app" BOOLEAN NOT NULL,
    "email" BOOLEAN NOT NULL,

    CONSTRAINT "notification_preference_pkey" PRIMARY KEY ("user_id","category")
);

-- CreateTable
CREATE TABLE "diagnostic_code" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "standard" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "cleared_at" TIMESTAMPTZ(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "diagnostic_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle" (
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "plate_number" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "year" INTEGER,
    "color" TEXT,
    "vin" TEXT,
    "asset_class" "AssetClass" NOT NULL DEFAULT 'POWERED',
    "group_id" UUID,
    "own_sensors" BOOLEAN NOT NULL DEFAULT false,
    "fuel_tank_volume" DOUBLE PRECISION,
    "initial_mileage" DOUBLE PRECISION,
    "speed_limit" INTEGER NOT NULL DEFAULT 90,
    "archived_at" TIMESTAMPTZ(3),
    "insurance_expiry" TIMESTAMPTZ(3),
    "inspection_expiry" TIMESTAMPTZ(3),
    "vehicle_type" "VehicleType",
    "fuel_type" "FuelType",
    "ownership_status" "OwnershipStatus",
    "emission_standard" TEXT,
    "payload_kg" DOUBLE PRECISION,
    "gross_weight_kg" INTEGER,
    "length_mm" INTEGER,
    "width_mm" INTEGER,
    "height_mm" INTEGER,
    "initial_engine_hours" DOUBLE PRECISION,
    "registration_expiry" TIMESTAMPTZ(3),
    "icon" TEXT,
    "notes" TEXT,
    "sim_phone" TEXT,
    "device_installed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_type" (
    "id" UUID NOT NULL,
    "vendor" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "protocol" TEXT,
    "property_schema" JSONB NOT NULL DEFAULT '[]',
    "parameter_hints" JSONB NOT NULL DEFAULT '[]',
    "sensor_template" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "device_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sensor" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "index" INTEGER NOT NULL DEFAULT 1,
    "parameter" TEXT NOT NULL,
    "unit" TEXT,
    "calculation_table" JSONB NOT NULL DEFAULT '[]',
    "lower_bound" DOUBLE PRECISION,
    "upper_bound" DOUBLE PRECISION,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "smoothing" INTEGER NOT NULL DEFAULT 0,
    "validator_id" UUID,
    "show_in_tooltip" BOOLEAN NOT NULL DEFAULT true,
    "show_in_table" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "config" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sensor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "partner_id" UUID,
    "channel_id" UUID,
    "device_type_id" UUID,
    "ident" TEXT,
    "name" TEXT,
    "device_type_name" TEXT,
    "phone" TEXT,
    "provider" "TelemetryProvider",
    "provider_device_id" TEXT,
    "configuration" JSONB,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "installed_at" TIMESTAMPTZ(3),
    "synced_at" TIMESTAMPTZ(3),
    "allocated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_assignment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "began_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_secret" (
    "organization_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "device_secret_pkey" PRIMARY KEY ("device_id","key")
);

-- CreateTable
CREATE TABLE "session" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" UUID NOT NULL,
    "impersonated_by" UUID,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "issuer" TEXT,
    "user_id" UUID NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ(3),
    "refresh_token_expires_at" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_client" (
    "id" UUID NOT NULL,
    "client_id" TEXT NOT NULL,
    "client_secret" TEXT,
    "client_discovery_id" TEXT,
    "disabled" BOOLEAN DEFAULT false,
    "skip_consent" BOOLEAN,
    "enable_end_session" BOOLEAN,
    "subject_type" TEXT,
    "scopes" TEXT[],
    "client_credentials_scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "user_id" UUID,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),
    "name" TEXT,
    "uri" TEXT,
    "icon" TEXT,
    "contacts" TEXT[],
    "tos" TEXT,
    "policy" TEXT,
    "software_id" TEXT,
    "software_version" TEXT,
    "software_statement" TEXT,
    "redirect_uris" TEXT[],
    "post_logout_redirect_uris" TEXT[],
    "backchannel_logout_uri" TEXT,
    "backchannel_logout_session_required" BOOLEAN,
    "token_endpoint_auth_method" TEXT,
    "application_type" TEXT,
    "jwks" TEXT,
    "jwks_uri" TEXT,
    "grant_types" TEXT[],
    "response_types" TEXT[],
    "require_pkce" BOOLEAN,
    "dpop_bound_access_tokens" BOOLEAN DEFAULT false,
    "reference_id" TEXT,
    "metadata" TEXT,

    CONSTRAINT "oauth_client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_resource" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "access_token_ttl" INTEGER,
    "refresh_token_ttl" INTEGER,
    "signing_algorithm" TEXT,
    "signing_key_id" TEXT,
    "allowed_scopes" TEXT[],
    "custom_claims" TEXT,
    "dpop_bound_access_tokens_required" BOOLEAN DEFAULT false,
    "disabled" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),
    "policy_version" INTEGER DEFAULT 1,
    "metadata" TEXT,

    CONSTRAINT "oauth_resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_client_resource" (
    "id" UUID NOT NULL,
    "client_id" TEXT NOT NULL,
    "resource_id" TEXT NOT NULL,
    "metadata" TEXT,
    "created_at" TIMESTAMPTZ(3),

    CONSTRAINT "oauth_client_resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_refresh_token" (
    "id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "session_id" UUID,
    "user_id" UUID NOT NULL,
    "reference_id" TEXT,
    "authorization_code_id" TEXT,
    "resources" TEXT[],
    "requested_user_info_claims" TEXT[],
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked" TIMESTAMPTZ(3),
    "rotated_at" TIMESTAMPTZ(3),
    "rotation_replay_response" TEXT,
    "rotation_replay_expires_at" TIMESTAMPTZ(3),
    "auth_time" TIMESTAMPTZ(3),
    "confirmation" TEXT,
    "scopes" TEXT[],

    CONSTRAINT "oauth_refresh_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_access_token" (
    "id" UUID NOT NULL,
    "token" TEXT,
    "client_id" TEXT NOT NULL,
    "session_id" UUID,
    "user_id" UUID,
    "reference_id" TEXT,
    "authorization_code_id" TEXT,
    "resources" TEXT[],
    "requested_user_info_claims" TEXT[],
    "refresh_id" UUID,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked" TIMESTAMPTZ(3),
    "confirmation" TEXT,
    "scopes" TEXT[],

    CONSTRAINT "oauth_access_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_consent" (
    "id" UUID NOT NULL,
    "client_id" TEXT NOT NULL,
    "user_id" UUID,
    "reference_id" TEXT,
    "resources" TEXT[],
    "requested_user_info_claims" TEXT[],
    "scopes" TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "oauth_consent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_client_assertion" (
    "assertion_key" TEXT NOT NULL,
    "id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "oauth_client_assertion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_subscription" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "event_type_filters" JSONB NOT NULL DEFAULT '[]',
    "headers" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "webhook_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_delivery" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "event_id" TEXT,
    "event_occurred_at" TIMESTAMPTZ(3),
    "activity_id" UUID,
    "status" "WebhookDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "status_code" INTEGER,
    "response_body" TEXT,
    "failure_reason" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "next_retry_at" TIMESTAMPTZ(3),
    "last_attempt_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "webhook_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_vehicle_grant" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_vehicle_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_group_grant" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_group_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calculator_state" (
    "device_key" TEXT NOT NULL,
    "calculator" TEXT NOT NULL,
    "state" JSONB NOT NULL,
    "expires_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "calculator_state_pkey" PRIMARY KEY ("calculator","device_key")
);

-- CreateTable
CREATE TABLE "telemetry" (
    "ident" TEXT NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "speed" INTEGER NOT NULL,
    "course" INTEGER NOT NULL,
    "ignition" INTEGER NOT NULL,
    "fuel_level" DOUBLE PRECISION,
    "mileage" DOUBLE PRECISION,
    "altitude" DOUBLE PRECISION,
    "satellites" INTEGER,
    "hdop" DOUBLE PRECISION,
    "gsm_signal" INTEGER,
    "battery_voltage" DOUBLE PRECISION,
    "external_voltage" DOUBLE PRECISION,
    "sensors" JSONB,

    CONSTRAINT "telemetry_pkey" PRIMARY KEY ("ident","timestamp")
) PARTITION BY RANGE ("timestamp");

-- CreateTable
CREATE TABLE "telemetry_hourly" (
    "ident" TEXT NOT NULL,
    "hour" TIMESTAMPTZ(3) NOT NULL,
    "points" BIGINT NOT NULL,
    "speed_sum" BIGINT NOT NULL,
    "max_speed" INTEGER NOT NULL,
    "min_mileage" DOUBLE PRECISION,
    "max_mileage" DOUBLE PRECISION,
    "min_engine_hours" DOUBLE PRECISION,
    "max_engine_hours" DOUBLE PRECISION,
    "fuel_points" BIGINT NOT NULL,
    "fuel_sum" DOUBLE PRECISION NOT NULL,
    "first_fuel" DOUBLE PRECISION,
    "first_fuel_at" TIMESTAMPTZ(3),
    "last_fuel" DOUBLE PRECISION,
    "last_fuel_at" TIMESTAMPTZ(3),
    "first_timestamp" TIMESTAMPTZ(3) NOT NULL,
    "last_timestamp" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "telemetry_hourly_pkey" PRIMARY KEY ("ident","hour")
);

-- CreateTable
CREATE TABLE "analysis_profile" (
    "id" UUID NOT NULL,
    "kind" "AnalysisProfileKind" NOT NULL,
    "scope" "AnalysisScope" NOT NULL,
    "organization_id" UUID,
    "group_id" UUID,
    "vehicle_id" UUID,
    "name" TEXT,
    "config" JSONB NOT NULL DEFAULT '{}',
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "analysis_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_accumulator" (
    "organization_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "kind" "AccumulatorKind" NOT NULL,
    "raw" DOUBLE PRECISION NOT NULL,
    "offset" DOUBLE PRECISION NOT NULL,
    "device_raw" DOUBLE PRECISION,
    "last_lat" DOUBLE PRECISION,
    "last_lon" DOUBLE PRECISION,
    "last_at" TIMESTAMPTZ(3),
    "last_on" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicle_accumulator_pkey" PRIMARY KEY ("vehicle_id","kind")
);

-- CreateTable
CREATE TABLE "sensor_mapping" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "tracker_type" TEXT NOT NULL,
    "definitions" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sensor_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "action" TEXT NOT NULL,
    "actor_id" UUID,
    "actor_type" "AuditActorType" NOT NULL DEFAULT 'USER',
    "api_key_id" UUID,
    "oauth_client_id" TEXT,
    "actor_email" TEXT,
    "actor_ip" TEXT,
    "target_type" TEXT,
    "target_id" TEXT,
    "target_name" TEXT,
    "changes" JSONB,
    "result" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "record_note" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "target_type" "RecordTargetType" NOT NULL,
    "target_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "record_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "api_key_id" UUID,
    "kind" "JobKind" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "input" JSONB NOT NULL,
    "result" JSONB,
    "storage_key" TEXT,
    "file_name" TEXT,
    "content_type" TEXT,
    "error" JSONB,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_action" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "event_type_id" UUID NOT NULL,
    "trigger" "EventActionTrigger" NOT NULL DEFAULT 'START',
    "message_template" TEXT,
    "severity" "Severity",
    "notify_in_app" BOOLEAN NOT NULL DEFAULT true,
    "notify_email" BOOLEAN NOT NULL DEFAULT false,
    "notify_webhook" BOOLEAN NOT NULL DEFAULT false,
    "notify_push" BOOLEAN NOT NULL DEFAULT false,
    "dedupe_window_sec" INTEGER NOT NULL DEFAULT 300,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_action_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_action_vehicle" (
    "organization_id" UUID NOT NULL,
    "event_action_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,

    CONSTRAINT "event_action_vehicle_pkey" PRIMARY KEY ("event_action_id","vehicle_id")
);

-- CreateTable
CREATE TABLE "event_action_group" (
    "organization_id" UUID NOT NULL,
    "event_action_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,

    CONSTRAINT "event_action_group_pkey" PRIMARY KEY ("event_action_id","group_id")
);

-- CreateTable
CREATE TABLE "event_action_geofence" (
    "organization_id" UUID NOT NULL,
    "event_action_id" UUID NOT NULL,
    "geofence_id" UUID NOT NULL,

    CONSTRAINT "event_action_geofence_pkey" PRIMARY KEY ("event_action_id","geofence_id")
);

-- CreateTable
CREATE TABLE "alert" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "action_id" UUID,
    "vehicle_id" UUID NOT NULL,
    "event_id" TEXT,
    "event_occurred_at" TIMESTAMPTZ(3),
    "activity_id" UUID,
    "type" TEXT NOT NULL,
    "severity" "Severity" NOT NULL DEFAULT 'LOW',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "status" "AlertStatus" NOT NULL DEFAULT 'NEW',
    "acknowledged_at" TIMESTAMPTZ(3),
    "acknowledged_by" UUID,
    "resolved_at" TIMESTAMPTZ(3),
    "resolved_by" UUID,
    "dedupe_key" TEXT NOT NULL,
    "dedupe_until" TIMESTAMPTZ(3) NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_delivery" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "alert_id" UUID NOT NULL,
    "channel" "AlertChannel" NOT NULL,
    "status" "AlertDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "delivered_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "alert_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_card" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "kpi_card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_assignment" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "began_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),
    "source" "AssignmentSource" NOT NULL DEFAULT 'DEVICE_KEY',
    "driver_key" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "driver_id" UUID,
    "kind" TEXT NOT NULL,
    "severity" "Severity" NOT NULL DEFAULT 'LOW',
    "calculator_version" INTEGER,
    "began_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),
    "metrics" JSONB NOT NULL DEFAULT '{}',
    "distance_m" DOUBLE PRECISION,
    "duration_s" INTEGER,
    "max_speed_kmh" DOUBLE PRECISION,
    "start_lat" DOUBLE PRECISION,
    "start_lon" DOUBLE PRECISION,
    "end_lat" DOUBLE PRECISION,
    "end_lon" DOUBLE PRECISION,
    "fuel_used_l" DOUBLE PRECISION,
    "partition" TEXT NOT NULL DEFAULT '',
    "category" TEXT,
    "comment" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_detail" (
    "organization_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "purpose" TEXT,
    "trip_type" "TripType" NOT NULL DEFAULT 'UNCLASSIFIED',
    "trip_category" TEXT,
    "driver_overridden" BOOLEAN NOT NULL DEFAULT false,
    "auto_classified" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customer_id" TEXT,
    "project_id" TEXT,
    "mileage_rate" DECIMAL(10,4),
    "start_address" TEXT,
    "end_address" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "trip_detail_pkey" PRIMARY KEY ("activity_id")
);

-- CreateTable
CREATE TABLE "device_token" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_key" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "scopes" TEXT[] DEFAULT ARRAY['read']::TEXT[],
    "created_by_id" UUID NOT NULL,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "api_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_plan" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "interval_meters" INTEGER,
    "interval_seconds" INTEGER,
    "interval_days" INTEGER,
    "lead_meters" INTEGER,
    "lead_seconds" INTEGER,
    "lead_days" INTEGER,
    "last_service_at" TIMESTAMPTZ(3),
    "last_service_meters" DOUBLE PRECISION,
    "last_service_seconds" DOUBLE PRECISION,
    "origin_at" TIMESTAMPTZ(3),
    "origin_meters" DOUBLE PRECISION,
    "origin_seconds" DOUBLE PRECISION,
    "last_notified_at" TIMESTAMPTZ(3),
    "last_notified_status" "MaintenanceStatus",
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "source_template_id" UUID,

    CONSTRAINT "maintenance_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_plan_template" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "group_id" UUID,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "interval_meters" INTEGER,
    "interval_seconds" INTEGER,
    "interval_days" INTEGER,
    "lead_meters" INTEGER,
    "lead_seconds" INTEGER,
    "lead_days" INTEGER,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "maintenance_plan_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_record" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "plan_id" UUID,
    "status" "MaintenanceRecordStatus" NOT NULL DEFAULT 'COMPLETED',
    "source_event_id" UUID,
    "name" TEXT NOT NULL,
    "performed_at" TIMESTAMPTZ(3) NOT NULL,
    "odometer_meters" DOUBLE PRECISION,
    "engine_seconds" DOUBLE PRECISION,
    "cost" DECIMAL(12,2),
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "vendor" TEXT,
    "notes" TEXT,
    "location" TEXT,
    "created_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "maintenance_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_record_item" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "kind" "MaintenanceItemKind" NOT NULL,
    "description" TEXT NOT NULL,
    "part_number" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "maintenance_record_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_attachment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_document_alert" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_key" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "expiry" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_document_alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_command" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "type" "DeviceCommandType" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "provider" "TelemetryProvider" NOT NULL,
    "status" "DeviceCommandStatus" NOT NULL DEFAULT 'PENDING',
    "provider_ref" TEXT,
    "error" TEXT,
    "ttl_seconds" INTEGER,
    "expires_at" TIMESTAMPTZ(3),
    "response" JSONB,
    "requested_by_id" UUID,
    "sent_at" TIMESTAMPTZ(3),
    "executed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "device_command_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "command_template" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "tracker_type" TEXT,
    "type" "DeviceCommandType" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "ttl_seconds" INTEGER,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "command_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "parent_id" UUID,
    "contact_email" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "partner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_credential" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "provider" "PartnerProvider" NOT NULL DEFAULT 'flespi',
    "ciphertext" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "key_version" INTEGER NOT NULL DEFAULT 1,
    "last_checked_at" TIMESTAMPTZ(3),
    "last_check_ok" BOOLEAN,
    "last_check_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "partner_credential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_channel" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "provider_channel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "protocol_name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "synced_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_run" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "template_id" UUID,
    "template_name" TEXT NOT NULL,
    "trigger" "ReportRunTrigger" NOT NULL,
    "requested_by_id" UUID,
    "parameters" JSONB NOT NULL,
    "status" "ReportRunStatus" NOT NULL DEFAULT 'QUEUED',
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "row_count" INTEGER,
    "error" TEXT,
    "result_storage_key" TEXT,
    "summary" JSONB,
    "result_expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_run_delivery" (
    "organization_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" "ReportRunDeliveryStatus" NOT NULL,
    "error" TEXT,
    "sent_at" TIMESTAMPTZ(3),

    CONSTRAINT "report_run_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "driver_name_idx" ON "driver" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "driver_phone_idx" ON "driver" USING GIN ("phone" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "driver_email_idx" ON "driver" USING GIN ("email" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "driver_license_number_idx" ON "driver" USING GIN ("license_number" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "driver_driver_key_idx" ON "driver" USING GIN ("driver_key" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "driver_organization_id_driver_key_key" ON "driver"("organization_id", "driver_key");

-- CreateIndex
CREATE UNIQUE INDEX "driver_organization_id_id_key" ON "driver"("organization_id", "id");

-- CreateIndex
CREATE INDEX "event_organization_id_timestamp_id_idx" ON "event"("organization_id", "timestamp" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "event_organization_id_type_timestamp_idx" ON "event"("organization_id", "type", "timestamp");

-- CreateIndex
CREATE INDEX "event_organization_id_vehicle_id_timestamp_idx" ON "event"("organization_id", "vehicle_id", "timestamp");

-- CreateIndex
CREATE INDEX "event_organization_id_vehicle_id_type_timestamp_idx" ON "event"("organization_id", "vehicle_id", "type", "timestamp");

-- CreateIndex
CREATE INDEX "event_organization_id_event_type_id_timestamp_idx" ON "event"("organization_id", "event_type_id", "timestamp" DESC);

-- CreateIndex
CREATE INDEX "event_organization_id_geofence_id_timestamp_idx" ON "event"("organization_id", "geofence_id", "timestamp" DESC);

-- CreateIndex
CREATE INDEX "event_vehicle_id_timestamp_idx" ON "event"("vehicle_id", "timestamp" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "event_vehicle_id_type_timestamp_dedupe_key_key" ON "event"("vehicle_id", "type", "timestamp", "dedupe_key");

-- CreateIndex
CREATE UNIQUE INDEX "event_type_config_slug_key" ON "event_type_config"("slug");

-- CreateIndex
CREATE INDEX "event_type_config_organization_id_idx" ON "event_type_config"("organization_id");

-- CreateIndex
CREATE INDEX "event_type_config_is_active_idx" ON "event_type_config"("is_active");

-- CreateIndex
CREATE INDEX "event_type_display_override_organization_id_event_type_id_idx" ON "event_type_display_override"("organization_id", "event_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_type_display_override_organization_id_event_type_id_key" ON "event_type_display_override"("organization_id", "event_type_id");

-- CreateIndex
CREATE INDEX "geofence_organization_id_category_idx" ON "geofence"("organization_id", "category");

-- CreateIndex
CREATE INDEX "geofence_organization_id_group_id_idx" ON "geofence"("organization_id", "group_id");

-- CreateIndex
CREATE INDEX "geofence_organization_id_idx" ON "geofence"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "geofence_organization_id_id_key" ON "geofence"("organization_id", "id");

-- CreateIndex
CREATE INDEX "geofence_vehicle_organization_id_vehicle_id_idx" ON "geofence_vehicle"("organization_id", "vehicle_id");

-- CreateIndex
CREATE INDEX "geofence_group_organization_id_is_active_idx" ON "geofence_group"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "geofence_group_organization_id_name_key" ON "geofence_group"("organization_id", "name");

-- CreateIndex
CREATE INDEX "group_organization_id_idx" ON "group"("organization_id");

-- CreateIndex
CREATE INDEX "group_organization_id_parent_id_idx" ON "group"("organization_id", "parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "group_organization_id_id_key" ON "group"("organization_id", "id");

-- CreateIndex
CREATE INDEX "notification_user_id_created_at_idx" ON "notification"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notification_user_id_is_read_created_at_idx" ON "notification"("user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "custom_field_definition_organization_id_entity_position_idx" ON "custom_field_definition"("organization_id", "entity", "position");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_definition_organization_id_entity_key_key" ON "custom_field_definition"("organization_id", "entity", "key");

-- CreateIndex
CREATE UNIQUE INDEX "organization_slug_key" ON "organization"("slug");

-- CreateIndex
CREATE INDEX "organization_partner_id_idx" ON "organization"("partner_id");

-- CreateIndex
CREATE INDEX "report_template_created_by_id_idx" ON "report_template"("created_by_id");

-- CreateIndex
CREATE INDEX "report_template_organization_id_idx" ON "report_template"("organization_id");

-- CreateIndex
CREATE INDEX "trip_expense_organization_id_activity_id_idx" ON "trip_expense"("organization_id", "activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE INDEX "user_organization_id_idx" ON "user"("organization_id");

-- CreateIndex
CREATE INDEX "user_organization_id_role_idx" ON "user"("organization_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_organization_id_id_key" ON "user"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_user_id_key" ON "user_preferences"("user_id");

-- CreateIndex
CREATE INDEX "notification_preference_organization_id_idx" ON "notification_preference"("organization_id");

-- CreateIndex
CREATE INDEX "diagnostic_code_organization_id_vehicle_id_is_active_idx" ON "diagnostic_code"("organization_id", "vehicle_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_code_vehicle_id_standard_code_key" ON "diagnostic_code"("vehicle_id", "standard", "code");

-- CreateIndex
CREATE INDEX "vehicle_custom_fields_idx" ON "vehicle" USING GIN ("custom_fields" jsonb_path_ops);

-- CreateIndex
CREATE INDEX "vehicle_name_idx" ON "vehicle" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "vehicle_plate_number_idx" ON "vehicle" USING GIN ("plate_number" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "vehicle_organization_id_group_id_idx" ON "vehicle"("organization_id", "group_id");

-- CreateIndex
CREATE INDEX "vehicle_organization_id_vehicle_type_idx" ON "vehicle"("organization_id", "vehicle_type");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_organization_id_id_key" ON "vehicle"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "device_type_vendor_model_key" ON "device_type"("vendor", "model");

-- CreateIndex
CREATE INDEX "sensor_organization_id_idx" ON "sensor"("organization_id");

-- CreateIndex
CREATE INDEX "sensor_organization_id_validator_id_idx" ON "sensor"("organization_id", "validator_id");

-- CreateIndex
CREATE UNIQUE INDEX "sensor_vehicle_id_name_key" ON "sensor"("vehicle_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sensor_vehicle_id_type_index_key" ON "sensor"("vehicle_id", "type", "index");

-- CreateIndex
CREATE UNIQUE INDEX "device_ident_key" ON "device"("ident");

-- CreateIndex
CREATE INDEX "device_organization_id_idx" ON "device"("organization_id");

-- CreateIndex
CREATE INDEX "device_organization_id_device_type_id_idx" ON "device"("organization_id", "device_type_id");

-- CreateIndex
CREATE INDEX "device_partner_id_organization_id_idx" ON "device"("partner_id", "organization_id");

-- CreateIndex
CREATE INDEX "device_channel_id_idx" ON "device"("channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_partner_id_provider_device_id_key" ON "device"("partner_id", "provider_device_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_organization_id_id_key" ON "device"("organization_id", "id");

-- CreateIndex
CREATE INDEX "device_assignment_organization_id_vehicle_id_began_at_idx" ON "device_assignment"("organization_id", "vehicle_id", "began_at");

-- CreateIndex
CREATE INDEX "device_assignment_organization_id_device_id_began_at_idx" ON "device_assignment"("organization_id", "device_id", "began_at");

-- CreateIndex
CREATE INDEX "session_organization_id_user_id_idx" ON "session"("organization_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "account_organization_id_user_id_idx" ON "account"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_client_client_id_key" ON "oauth_client"("client_id");

-- CreateIndex
CREATE INDEX "oauth_client_user_id_idx" ON "oauth_client"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_resource_identifier_key" ON "oauth_resource"("identifier");

-- CreateIndex
CREATE INDEX "oauth_client_resource_resource_id_idx" ON "oauth_client_resource"("resource_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_client_resource_client_id_resource_id_key" ON "oauth_client_resource"("client_id", "resource_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_refresh_token_token_key" ON "oauth_refresh_token"("token");

-- CreateIndex
CREATE INDEX "oauth_refresh_token_client_id_idx" ON "oauth_refresh_token"("client_id");

-- CreateIndex
CREATE INDEX "oauth_refresh_token_session_id_idx" ON "oauth_refresh_token"("session_id");

-- CreateIndex
CREATE INDEX "oauth_refresh_token_user_id_idx" ON "oauth_refresh_token"("user_id");

-- CreateIndex
CREATE INDEX "oauth_refresh_token_authorization_code_id_idx" ON "oauth_refresh_token"("authorization_code_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_access_token_token_key" ON "oauth_access_token"("token");

-- CreateIndex
CREATE INDEX "oauth_access_token_client_id_idx" ON "oauth_access_token"("client_id");

-- CreateIndex
CREATE INDEX "oauth_access_token_session_id_idx" ON "oauth_access_token"("session_id");

-- CreateIndex
CREATE INDEX "oauth_access_token_user_id_idx" ON "oauth_access_token"("user_id");

-- CreateIndex
CREATE INDEX "oauth_access_token_authorization_code_id_idx" ON "oauth_access_token"("authorization_code_id");

-- CreateIndex
CREATE INDEX "oauth_access_token_refresh_id_idx" ON "oauth_access_token"("refresh_id");

-- CreateIndex
CREATE INDEX "oauth_consent_client_id_idx" ON "oauth_consent"("client_id");

-- CreateIndex
CREATE INDEX "oauth_consent_user_id_idx" ON "oauth_consent"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_client_assertion_assertion_key_key" ON "oauth_client_assertion"("assertion_key");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_subscription_organization_id_url_key" ON "webhook_subscription"("organization_id", "url");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_subscription_organization_id_id_key" ON "webhook_subscription"("organization_id", "id");

-- CreateIndex
CREATE INDEX "webhook_delivery_organization_id_subscription_id_status_idx" ON "webhook_delivery"("organization_id", "subscription_id", "status");

-- CreateIndex
CREATE INDEX "webhook_delivery_organization_id_subscription_id_created_at_idx" ON "webhook_delivery"("organization_id", "subscription_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "webhook_delivery_status_next_retry_at_idx" ON "webhook_delivery"("status", "next_retry_at");

-- CreateIndex
CREATE INDEX "webhook_delivery_created_at_idx" ON "webhook_delivery"("created_at");

-- CreateIndex
CREATE INDEX "webhook_delivery_organization_id_event_id_idx" ON "webhook_delivery"("organization_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_delivery_subscription_id_event_id_key" ON "webhook_delivery"("subscription_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_delivery_subscription_id_activity_id_key" ON "webhook_delivery"("subscription_id", "activity_id");

-- CreateIndex
CREATE INDEX "user_vehicle_grant_organization_id_user_id_idx" ON "user_vehicle_grant"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "user_vehicle_grant_organization_id_vehicle_id_idx" ON "user_vehicle_grant"("organization_id", "vehicle_id");

-- CreateIndex
CREATE INDEX "user_vehicle_grant_organization_id_idx" ON "user_vehicle_grant"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_vehicle_grant_user_id_vehicle_id_key" ON "user_vehicle_grant"("user_id", "vehicle_id");

-- CreateIndex
CREATE INDEX "user_group_grant_organization_id_user_id_idx" ON "user_group_grant"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "user_group_grant_organization_id_group_id_idx" ON "user_group_grant"("organization_id", "group_id");

-- CreateIndex
CREATE INDEX "user_group_grant_organization_id_idx" ON "user_group_grant"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_group_grant_user_id_group_id_key" ON "user_group_grant"("user_id", "group_id");

-- CreateIndex
CREATE INDEX "calculator_state_updated_at_idx" ON "calculator_state"("updated_at");

-- CreateIndex
CREATE INDEX "telemetry_timestamp_idx" ON "telemetry" USING BRIN ("timestamp");

-- CreateIndex
CREATE INDEX "telemetry_hourly_hour_idx" ON "telemetry_hourly" USING BRIN ("hour");

-- CreateIndex
CREATE INDEX "analysis_profile_scope_is_active_idx" ON "analysis_profile"("scope", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "analysis_profile_kind_organization_id_key" ON "analysis_profile"("kind", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "analysis_profile_kind_group_id_key" ON "analysis_profile"("kind", "group_id");

-- CreateIndex
CREATE UNIQUE INDEX "analysis_profile_kind_vehicle_id_key" ON "analysis_profile"("kind", "vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "sensor_mapping_organization_id_tracker_type_key" ON "sensor_mapping"("organization_id", "tracker_type");

-- CreateIndex
CREATE INDEX "audit_log_organization_id_created_at_id_idx" ON "audit_log"("organization_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "audit_log_organization_id_action_created_at_id_idx" ON "audit_log"("organization_id", "action", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "audit_log_actor_id_created_at_idx" ON "audit_log"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_api_key_id_created_at_idx" ON "audit_log"("api_key_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_oauth_client_id_created_at_idx" ON "audit_log"("oauth_client_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_target_type_target_id_created_at_idx" ON "audit_log"("target_type", "target_id", "created_at");

-- CreateIndex
CREATE INDEX "record_note_organization_id_target_type_target_id_created_a_idx" ON "record_note"("organization_id", "target_type", "target_id", "created_at");

-- CreateIndex
CREATE INDEX "job_organization_id_created_at_idx" ON "job"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "job_organization_id_created_by_id_created_at_idx" ON "job"("organization_id", "created_by_id", "created_at");

-- CreateIndex
CREATE INDEX "job_organization_id_status_created_at_idx" ON "job"("organization_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "job_organization_id_expires_at_idx" ON "job"("organization_id", "expires_at");

-- CreateIndex
CREATE INDEX "job_organization_id_api_key_id_idx" ON "job"("organization_id", "api_key_id");

-- CreateIndex
CREATE INDEX "event_action_organization_id_is_enabled_idx" ON "event_action"("organization_id", "is_enabled");

-- CreateIndex
CREATE INDEX "event_action_organization_id_event_type_id_idx" ON "event_action"("organization_id", "event_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_action_organization_id_id_key" ON "event_action"("organization_id", "id");

-- CreateIndex
CREATE INDEX "event_action_vehicle_organization_id_vehicle_id_idx" ON "event_action_vehicle"("organization_id", "vehicle_id");

-- CreateIndex
CREATE INDEX "event_action_group_organization_id_group_id_idx" ON "event_action_group"("organization_id", "group_id");

-- CreateIndex
CREATE INDEX "event_action_geofence_organization_id_geofence_id_idx" ON "event_action_geofence"("organization_id", "geofence_id");

-- CreateIndex
CREATE UNIQUE INDEX "alert_dedupe_key_key" ON "alert"("dedupe_key");

-- CreateIndex
CREATE INDEX "alert_organization_id_status_timestamp_idx" ON "alert"("organization_id", "status", "timestamp");

-- CreateIndex
CREATE INDEX "alert_organization_id_vehicle_id_timestamp_idx" ON "alert"("organization_id", "vehicle_id", "timestamp");

-- CreateIndex
CREATE INDEX "alert_organization_id_timestamp_id_idx" ON "alert"("organization_id", "timestamp" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "alert_timestamp_idx" ON "alert"("timestamp");

-- CreateIndex
CREATE INDEX "alert_organization_id_action_id_idx" ON "alert"("organization_id", "action_id");

-- CreateIndex
CREATE UNIQUE INDEX "alert_organization_id_id_key" ON "alert"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "alert_delivery_alert_id_channel_key" ON "alert_delivery"("alert_id", "channel");

-- CreateIndex
CREATE INDEX "kpi_card_organization_id_is_active_idx" ON "kpi_card"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "driver_assignment_organization_id_vehicle_id_began_at_idx" ON "driver_assignment"("organization_id", "vehicle_id", "began_at");

-- CreateIndex
CREATE INDEX "driver_assignment_organization_id_driver_id_began_at_idx" ON "driver_assignment"("organization_id", "driver_id", "began_at");

-- CreateIndex
CREATE INDEX "driver_assignment_organization_id_ended_at_idx" ON "driver_assignment"("organization_id", "ended_at");

-- CreateIndex
CREATE INDEX "activity_organization_id_began_at_id_idx" ON "activity"("organization_id", "began_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "activity_organization_id_vehicle_id_began_at_idx" ON "activity"("organization_id", "vehicle_id", "began_at");

-- CreateIndex
CREATE INDEX "activity_organization_id_kind_began_at_id_idx" ON "activity"("organization_id", "kind", "began_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "activity_organization_id_kind_ended_at_id_idx" ON "activity"("organization_id", "kind", "ended_at", "id");

-- CreateIndex
CREATE INDEX "activity_organization_id_kind_distance_m_id_idx" ON "activity"("organization_id", "kind", "distance_m", "id");

-- CreateIndex
CREATE INDEX "activity_organization_id_kind_duration_s_id_idx" ON "activity"("organization_id", "kind", "duration_s", "id");

-- CreateIndex
CREATE INDEX "activity_organization_id_kind_max_speed_kmh_id_idx" ON "activity"("organization_id", "kind", "max_speed_kmh", "id");

-- CreateIndex
CREATE INDEX "activity_vehicle_id_kind_began_at_idx" ON "activity"("vehicle_id", "kind", "began_at" DESC);

-- CreateIndex
CREATE INDEX "activity_organization_id_driver_id_began_at_idx" ON "activity"("organization_id", "driver_id", "began_at");

-- CreateIndex
CREATE UNIQUE INDEX "activity_vehicle_id_kind_partition_began_at_key" ON "activity"("vehicle_id", "kind", "partition", "began_at");

-- CreateIndex
CREATE UNIQUE INDEX "activity_organization_id_id_key" ON "activity"("organization_id", "id");

-- CreateIndex
CREATE INDEX "trip_detail_organization_id_trip_type_idx" ON "trip_detail"("organization_id", "trip_type");

-- CreateIndex
CREATE UNIQUE INDEX "trip_detail_organization_id_activity_id_key" ON "trip_detail"("organization_id", "activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_token_token_key" ON "device_token"("token");

-- CreateIndex
CREATE INDEX "device_token_organization_id_user_id_idx" ON "device_token"("organization_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "api_key_hash_key" ON "api_key"("hash");

-- CreateIndex
CREATE INDEX "api_key_organization_id_revoked_at_idx" ON "api_key"("organization_id", "revoked_at");

-- CreateIndex
CREATE INDEX "api_key_organization_id_created_by_id_idx" ON "api_key"("organization_id", "created_by_id");

-- CreateIndex
CREATE INDEX "maintenance_plan_organization_id_is_enabled_idx" ON "maintenance_plan"("organization_id", "is_enabled");

-- CreateIndex
CREATE INDEX "maintenance_plan_organization_id_source_template_id_idx" ON "maintenance_plan"("organization_id", "source_template_id");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_plan_vehicle_id_source_template_id_key" ON "maintenance_plan"("vehicle_id", "source_template_id");

-- CreateIndex
CREATE INDEX "maintenance_plan_template_organization_id_idx" ON "maintenance_plan_template"("organization_id");

-- CreateIndex
CREATE INDEX "maintenance_plan_template_organization_id_group_id_idx" ON "maintenance_plan_template"("organization_id", "group_id");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_record_source_event_id_key" ON "maintenance_record"("source_event_id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_performed_at_id_idx" ON "maintenance_record"("organization_id", "performed_at", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_vehicle_id_performed_at__idx" ON "maintenance_record"("organization_id", "vehicle_id", "performed_at", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_name_id_idx" ON "maintenance_record"("organization_id", "name", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_odometer_meters_id_idx" ON "maintenance_record"("organization_id", "odometer_meters", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_engine_seconds_id_idx" ON "maintenance_record"("organization_id", "engine_seconds", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_vendor_id_idx" ON "maintenance_record"("organization_id", "vendor", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_cost_id_idx" ON "maintenance_record"("organization_id", "cost", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_plan_id_idx" ON "maintenance_record"("organization_id", "plan_id");

-- CreateIndex
CREATE INDEX "maintenance_record_organization_id_status_idx" ON "maintenance_record"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_record_organization_id_id_key" ON "maintenance_record"("organization_id", "id");

-- CreateIndex
CREATE INDEX "maintenance_record_item_organization_id_record_id_idx" ON "maintenance_record_item"("organization_id", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_attachment_storage_key_key" ON "maintenance_attachment"("storage_key");

-- CreateIndex
CREATE INDEX "maintenance_attachment_organization_id_record_id_idx" ON "maintenance_attachment"("organization_id", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_document_alert_organization_id_document_key_typ_key" ON "maintenance_document_alert"("organization_id", "document_key", "type", "expiry");

-- CreateIndex
CREATE INDEX "device_command_organization_id_created_at_idx" ON "device_command"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "device_command_created_at_idx" ON "device_command"("created_at");

-- CreateIndex
CREATE INDEX "device_command_organization_id_vehicle_id_created_at_idx" ON "device_command"("organization_id", "vehicle_id", "created_at");

-- CreateIndex
CREATE INDEX "device_command_organization_id_status_expires_at_idx" ON "device_command"("organization_id", "status", "expires_at");

-- CreateIndex
CREATE INDEX "command_template_organization_id_tracker_type_idx" ON "command_template"("organization_id", "tracker_type");

-- CreateIndex
CREATE UNIQUE INDEX "partner_slug_key" ON "partner"("slug");

-- CreateIndex
CREATE INDEX "partner_parent_id_idx" ON "partner"("parent_id");

-- CreateIndex
CREATE INDEX "partner_is_active_idx" ON "partner"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "partner_credential_partner_id_key" ON "partner_credential"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "partner_channel_partner_id_provider_channel_id_key" ON "partner_channel"("partner_id", "provider_channel_id");

-- CreateIndex
CREATE INDEX "report_run_organization_id_template_id_created_at_id_idx" ON "report_run"("organization_id", "template_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "report_run_organization_id_result_expires_at_idx" ON "report_run"("organization_id", "result_expires_at");

-- CreateIndex
CREATE INDEX "report_run_organization_id_template_id_idx" ON "report_run"("organization_id", "template_id");

-- CreateIndex
CREATE INDEX "report_run_organization_id_requested_by_id_idx" ON "report_run"("organization_id", "requested_by_id");

-- CreateIndex
CREATE INDEX "report_run_organization_id_status_started_at_idx" ON "report_run"("organization_id", "status", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "report_run_organization_id_id_key" ON "report_run"("organization_id", "id");

-- CreateIndex
CREATE INDEX "report_run_delivery_organization_id_run_id_idx" ON "report_run_delivery"("organization_id", "run_id");

-- AddForeignKey
ALTER TABLE "driver" ADD CONSTRAINT "driver_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "event_type_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_geofence_id_fkey" FOREIGN KEY ("geofence_id") REFERENCES "geofence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "device"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_type_config" ADD CONSTRAINT "event_type_config_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_type_display_override" ADD CONSTRAINT "event_type_display_override_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_type_display_override" ADD CONSTRAINT "event_type_display_override_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "event_type_config"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence" ADD CONSTRAINT "geofence_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "geofence_group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence" ADD CONSTRAINT "geofence_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_vehicle" ADD CONSTRAINT "geofence_vehicle_organization_id_geofence_id_fkey" FOREIGN KEY ("organization_id", "geofence_id") REFERENCES "geofence"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_vehicle" ADD CONSTRAINT "geofence_vehicle_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_vehicle" ADD CONSTRAINT "geofence_vehicle_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_group" ADD CONSTRAINT "geofence_group_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group" ADD CONSTRAINT "group_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group" ADD CONSTRAINT "group_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_definition" ADD CONSTRAINT "custom_field_definition_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_template" ADD CONSTRAINT "report_template_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_template" ADD CONSTRAINT "report_template_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_setting" ADD CONSTRAINT "org_setting_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expense" ADD CONSTRAINT "trip_expense_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expense" ADD CONSTRAINT "trip_expense_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preference" ADD CONSTRAINT "notification_preference_organization_id_user_id_fkey" FOREIGN KEY ("organization_id", "user_id") REFERENCES "user"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preference" ADD CONSTRAINT "notification_preference_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_code" ADD CONSTRAINT "diagnostic_code_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_code" ADD CONSTRAINT "diagnostic_code_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle" ADD CONSTRAINT "vehicle_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle" ADD CONSTRAINT "vehicle_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sensor" ADD CONSTRAINT "sensor_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sensor" ADD CONSTRAINT "sensor_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sensor" ADD CONSTRAINT "sensor_validator_id_fkey" FOREIGN KEY ("validator_id") REFERENCES "sensor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "partner_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_device_type_id_fkey" FOREIGN KEY ("device_type_id") REFERENCES "device_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_assignment" ADD CONSTRAINT "device_assignment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_assignment" ADD CONSTRAINT "device_assignment_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_assignment" ADD CONSTRAINT "device_assignment_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_secret" ADD CONSTRAINT "device_secret_organization_id_device_id_fkey" FOREIGN KEY ("organization_id", "device_id") REFERENCES "device"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_secret" ADD CONSTRAINT "device_secret_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_client" ADD CONSTRAINT "oauth_client_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_client_resource" ADD CONSTRAINT "oauth_client_resource_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_client"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_client_resource" ADD CONSTRAINT "oauth_client_resource_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "oauth_resource"("identifier") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_client"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_access_token" ADD CONSTRAINT "oauth_access_token_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_client"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_access_token" ADD CONSTRAINT "oauth_access_token_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_access_token" ADD CONSTRAINT "oauth_access_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_access_token" ADD CONSTRAINT "oauth_access_token_refresh_id_fkey" FOREIGN KEY ("refresh_id") REFERENCES "oauth_refresh_token"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_consent" ADD CONSTRAINT "oauth_consent_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_client"("client_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_consent" ADD CONSTRAINT "oauth_consent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_subscription" ADD CONSTRAINT "webhook_subscription_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_delivery" ADD CONSTRAINT "webhook_delivery_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "webhook_subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_delivery" ADD CONSTRAINT "webhook_delivery_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_vehicle_grant" ADD CONSTRAINT "user_vehicle_grant_organization_id_user_id_fkey" FOREIGN KEY ("organization_id", "user_id") REFERENCES "user"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_vehicle_grant" ADD CONSTRAINT "user_vehicle_grant_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_vehicle_grant" ADD CONSTRAINT "user_vehicle_grant_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_group_grant" ADD CONSTRAINT "user_group_grant_organization_id_user_id_fkey" FOREIGN KEY ("organization_id", "user_id") REFERENCES "user"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_group_grant" ADD CONSTRAINT "user_group_grant_organization_id_group_id_fkey" FOREIGN KEY ("organization_id", "group_id") REFERENCES "group"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_group_grant" ADD CONSTRAINT "user_group_grant_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_profile" ADD CONSTRAINT "analysis_profile_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_profile" ADD CONSTRAINT "analysis_profile_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_profile" ADD CONSTRAINT "analysis_profile_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_accumulator" ADD CONSTRAINT "vehicle_accumulator_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_accumulator" ADD CONSTRAINT "vehicle_accumulator_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sensor_mapping" ADD CONSTRAINT "sensor_mapping_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "record_note" ADD CONSTRAINT "record_note_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job" ADD CONSTRAINT "job_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job" ADD CONSTRAINT "job_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job" ADD CONSTRAINT "job_api_key_id_fkey" FOREIGN KEY ("api_key_id") REFERENCES "api_key"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action" ADD CONSTRAINT "event_action_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action" ADD CONSTRAINT "event_action_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "event_type_config"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_vehicle" ADD CONSTRAINT "event_action_vehicle_organization_id_event_action_id_fkey" FOREIGN KEY ("organization_id", "event_action_id") REFERENCES "event_action"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_vehicle" ADD CONSTRAINT "event_action_vehicle_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_vehicle" ADD CONSTRAINT "event_action_vehicle_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_group" ADD CONSTRAINT "event_action_group_organization_id_event_action_id_fkey" FOREIGN KEY ("organization_id", "event_action_id") REFERENCES "event_action"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_group" ADD CONSTRAINT "event_action_group_organization_id_group_id_fkey" FOREIGN KEY ("organization_id", "group_id") REFERENCES "group"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_group" ADD CONSTRAINT "event_action_group_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_geofence" ADD CONSTRAINT "event_action_geofence_organization_id_event_action_id_fkey" FOREIGN KEY ("organization_id", "event_action_id") REFERENCES "event_action"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_geofence" ADD CONSTRAINT "event_action_geofence_organization_id_geofence_id_fkey" FOREIGN KEY ("organization_id", "geofence_id") REFERENCES "geofence"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_action_geofence" ADD CONSTRAINT "event_action_geofence_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "event_action"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert" ADD CONSTRAINT "alert_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_alert_id_fkey" FOREIGN KEY ("alert_id") REFERENCES "alert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_card" ADD CONSTRAINT "kpi_card_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_assignment" ADD CONSTRAINT "driver_assignment_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_assignment" ADD CONSTRAINT "driver_assignment_organization_id_driver_id_fkey" FOREIGN KEY ("organization_id", "driver_id") REFERENCES "driver"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_assignment" ADD CONSTRAINT "driver_assignment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_organization_id_vehicle_id_fkey" FOREIGN KEY ("organization_id", "vehicle_id") REFERENCES "vehicle"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_organization_id_driver_id_fkey" FOREIGN KEY ("organization_id", "driver_id") REFERENCES "driver"("organization_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_detail" ADD CONSTRAINT "trip_detail_organization_id_activity_id_fkey" FOREIGN KEY ("organization_id", "activity_id") REFERENCES "activity"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_detail" ADD CONSTRAINT "trip_detail_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_token" ADD CONSTRAINT "device_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_token" ADD CONSTRAINT "device_token_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_key" ADD CONSTRAINT "api_key_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_key" ADD CONSTRAINT "api_key_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan" ADD CONSTRAINT "maintenance_plan_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan" ADD CONSTRAINT "maintenance_plan_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan_template" ADD CONSTRAINT "maintenance_plan_template_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan_template" ADD CONSTRAINT "maintenance_plan_template_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_record" ADD CONSTRAINT "maintenance_record_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_record" ADD CONSTRAINT "maintenance_record_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_record" ADD CONSTRAINT "maintenance_record_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_record_item" ADD CONSTRAINT "maintenance_record_item_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "maintenance_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_record_item" ADD CONSTRAINT "maintenance_record_item_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_attachment" ADD CONSTRAINT "maintenance_attachment_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "maintenance_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_attachment" ADD CONSTRAINT "maintenance_attachment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_document_alert" ADD CONSTRAINT "maintenance_document_alert_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_command" ADD CONSTRAINT "device_command_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_command" ADD CONSTRAINT "device_command_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "command_template" ADD CONSTRAINT "command_template_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner" ADD CONSTRAINT "partner_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_credential" ADD CONSTRAINT "partner_credential_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_channel" ADD CONSTRAINT "partner_channel_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_run" ADD CONSTRAINT "report_run_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_run" ADD CONSTRAINT "report_run_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "report_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_run" ADD CONSTRAINT "report_run_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_run_delivery" ADD CONSTRAINT "report_run_delivery_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "report_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_run_delivery" ADD CONSTRAINT "report_run_delivery_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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

-- PostgreSQL can clear just the optional reference in a compound FK.
-- Prisma cannot express SET NULL (column), and clearing organization_id is forbidden.
ALTER TABLE "activity" DROP CONSTRAINT "activity_organization_id_driver_id_fkey";
ALTER TABLE "activity" ADD CONSTRAINT "activity_organization_id_driver_id_fkey"
  FOREIGN KEY ("organization_id", "driver_id") REFERENCES "driver" ("organization_id", "id")
  ON DELETE SET NULL ("driver_id") ON UPDATE CASCADE;

-- One default partition per partitioned table, so a row dated outside every
-- created range (a back-dated import, a replay, a bad clock) is still stored.
CREATE TABLE "part"."event_default" PARTITION OF "public"."event" DEFAULT;
CREATE TABLE "part"."audit_log_default" PARTITION OF "public"."audit_log" DEFAULT;
CREATE TABLE "part"."notification_default" PARTITION OF "public"."notification" DEFAULT;
CREATE TABLE "part"."telemetry_default" PARTITION OF "public"."telemetry" DEFAULT;

-- Creates `part.<child>` for [lo, hi) of `parent`, ranged on `col`. Rows the
-- default partition already holds for that range are moved in, because
-- PostgreSQL refuses to attach a partition that overlaps them. Safe to call
-- twice and from two processes at once.
CREATE FUNCTION "part"."ensure_partition"(parent text, child text, col text, lo timestamptz, hi timestamptz)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  moved text := 'moved_' || child;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('part.' || child));
  IF to_regclass(format('part.%I', child)) IS NOT NULL THEN
    RETURN false;
  END IF;
  EXECUTE format(
    'CREATE TEMP TABLE %I ON COMMIT DROP AS WITH d AS (DELETE FROM part.%I WHERE %I >= %L AND %I < %L RETURNING *) SELECT * FROM d',
    moved, parent || '_default', col, lo, col, hi
  );
  EXECUTE format(
    'CREATE TABLE part.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
    child, parent, lo, hi
  );
  EXECUTE format('INSERT INTO public.%I SELECT * FROM %I', parent, moved);
  RETURN true;
END;
$$;
