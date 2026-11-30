import { exactTrue, orDefault, raw, trimmedDefault } from './parsers.js';

export const telemetrySchema = {
  LOG_RAW_FIELDS: exactTrue.describe(
    'Logs raw webhook field names for debugging ingest. Only the exact string true enables it; default false.'
  ),
  LOG_RAW_VALUES: exactTrue.describe(
    'Logs raw webhook values for debugging ingest. Only the exact string true enables it; default false.'
  ),
  ALLOW_FLESPI_IP_BYPASS: exactTrue.describe(
    'Accepts Flespi webhooks on source IP alone, skipping signature checks. Only the exact string true enables it; default false.'
  ),
  ALLOW_UNAUTHENTICATED_INGEST: exactTrue.describe(
    'Accepts telemetry without a credential. Ignored when `NODE_ENV=production`; without it an unconfigured provider answers `500`. Only the exact string true enables it; default false.'
  ),
  FLESPI_API_URL: trimmedDefault('https://flespi.io').describe('Flespi REST base URL.'),
  FLESPI_TOKEN: raw.describe('Deployment-wide Flespi token. Default: unset.'),
  FLESPI_TRUSTED_IPS: orDefault('185.213.2.0/24').describe('CIDRs trusted by the IP bypass.'),
  FLESPI_WEBHOOK_SECRET: raw.describe(
    'HMAC secret Flespi payloads are checked against. Default: unset.'
  ),
  GENERIC_COMMAND_SECRET: raw.describe(
    'Bearer secret posted with outbound generic commands. Default: unset.'
  ),
  GENERIC_COMMAND_URL: raw.describe('Endpoint Routly posts canonical commands to. Default: unset.'),
  GENERIC_PROVIDER_FIELD_MAPPING: raw.describe(
    'Maps generic payload fields to canonical telemetry names. Default: canonical field names; invalid JSON or schema falls back.'
  ),
  GENERIC_WEBHOOK_SECRET: raw.describe(
    'Secret generic payloads are checked against. Default: unset.'
  ),
  TRACCAR_API_TOKEN: raw.describe('Token for the Traccar REST API. Default: unset.'),
  TRACCAR_MILEAGE_SOURCE: raw.describe(
    'Odometer field read from Traccar payloads. Default: totalDistance; trim; invalid values fall back independently.'
  ),
  TRACCAR_SPEED_UNIT: raw.describe(
    'Speed unit in Traccar payloads; set `kmh` when the gateway already converts. Default: knots; trim; invalid values fall back independently.'
  ),
  TRACCAR_TIME_SOURCE: raw.describe(
    'Message time source: fix or device clock. Default: fixTime; trim; invalid values fall back independently.'
  ),
  TRACCAR_URL: raw.describe('Traccar REST base URL. Default: unset.'),
  TRACCAR_WEBHOOK_SECRET: raw.describe(
    'Secret Traccar payloads are checked against. Default: unset.'
  ),
};
