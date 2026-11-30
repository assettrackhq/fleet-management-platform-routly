import type { FastifyDynamicSwaggerOptions } from '@fastify/swagger';
import { problemSchemas } from './problem.js';

/**
 * The static half of the API document: description, security schemes, tags.
 * The per-operation half (errors, operationId, security) is `postprocess.ts`.
 */

const DESCRIPTION = `Routly is a fleet-management API: vehicles, trips, drivers, geofences, events, maintenance, fuel, reports and administration. Everything is JSON under \`/v1\`.

## Authentication
Send one of these on every request (except \`/health\`, \`/webhook\` and \`/auth\`, which are public):
- \`Authorization: Bearer rk_...\` or \`X-API-Key: rk_...\`: an API key created in the admin console. It carries scopes and is limited by the role of the user who created it.
- \`Authorization: Bearer <token>\`: a session token, or an OAuth 2.0 access token (authorization code flow with PKCE).

## Scopes
\`read\` (view data), \`write\` (create, change, delete), \`commands\` (send vehicle commands), \`admin\` (administration endpoints under \`/v1/admin\`, and writes to analysis profiles, devices, device types and trip and fuel recalculations). A scope never lifts a request past the caller's role. API keys may also hold \`commands:control\` for immobiliser, output, reboot and raw device commands; it is never offered through OAuth.

## Errors
Every 4xx/5xx is an RFC 7807 problem document (\`type\`, \`title\`, \`status\`, \`detail\`, \`traceId\`, \`errorCode\`, and \`errors[]\` for validation failures). Branch on \`status\` and \`errorCode\`, not on \`detail\`.

## Pagination
Paginated lists take \`page\` (1-based) and \`limit\` and answer \`{ data: [...], pagination: { page, limit, total, totalPages } }\`. Unpaginated lists answer \`{ data: [...] }\`.

## Retries and limits
Send an \`Idempotency-Key\` header (any unique string) on POST requests you may retry: a repeat with the same key replays the first result instead of repeating the side effect. Responses carry \`X-RateLimit-Limit\`, \`X-RateLimit-Remaining\` and \`X-RateLimit-Reset\`. Exceeding the limit returns 429 with \`Retry-After\` in seconds; admin endpoints have a stricter limit.`;

const openapiInfo = {
  title: 'Routly API',
  description: DESCRIPTION,
  version: '0.2.0',
};

const securitySchemes = {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    description:
      'Opaque bearer token: a session token, an OAuth 2.0 access token, or an API key (`Authorization: Bearer rk_...`).',
  },
  apiKeyHeader: {
    type: 'apiKey',
    in: 'header',
    name: 'X-API-Key',
    description: 'An API key (`rk_...`) created in the admin console, sent as a header.',
  },
  oauth2: {
    type: 'oauth2',
    description: 'OAuth 2.0 authorization code flow; PKCE (S256) is required.',
    flows: {
      authorizationCode: {
        authorizationUrl: '/api/auth/oauth2/authorize',
        tokenUrl: '/api/auth/oauth2/token',
        scopes: {
          read: 'Read fleet data: vehicles, trips, drivers, events, reports.',
          write: 'Create, update and delete resources.',
          commands: 'Send vehicle commands (not immobiliser, output, reboot or raw commands).',
          admin: 'Use administration endpoints; the user still needs the matching role.',
        },
      },
    },
  },
};

/** Any one of the three authenticates a request. */
const globalSecurity = [{ bearerAuth: [] }, { apiKeyHeader: [] }, { oauth2: [] }];

const tags = [
  { name: 'vehicles', description: 'Vehicles: list, details, tracks, telemetry and commands' },
  { name: 'custom-fields', description: 'Organization-defined vehicle fields and their lifecycle' },
  { name: 'drivers', description: 'Driver management' },
  { name: 'trips', description: 'Trip logbook and expenses' },
  { name: 'events', description: 'Events raised by vehicles and trackers' },
  { name: 'event-config', description: 'Per-vehicle event type configuration' },
  { name: 'alerts', description: 'Alert rules and alert instances' },
  { name: 'geofences', description: 'Geofence management and events' },
  { name: 'groups', description: 'Vehicle groups and the group tree' },
  { name: 'maintenance', description: 'Maintenance plans, schedules and records' },
  { name: 'fuel', description: 'Fuel transactions and consumption' },
  { name: 'activities', description: 'Vehicle activity feed' },
  { name: 'analytics', description: 'Fleet analytics and aggregated statistics' },
  { name: 'analysis-profiles', description: 'Analysis profiles for driving-behaviour scoring' },
  { name: 'driving', description: 'Driving scores and driving reports' },
  { name: 'ecodriving', description: 'Eco-driving scores and violations' },
  { name: 'kpi', description: 'KPI values and trends' },
  { name: 'kpi-cards', description: 'Dashboard KPI card configuration' },
  { name: 'fleet', description: 'Fleet-wide overview' },
  { name: 'reports', description: 'Report templates and generation' },
  { name: 'notifications', description: 'User notifications and device tokens' },
  { name: 'users', description: 'User profile and preferences' },
  {
    name: 'devices',
    description: 'Trackers, their type catalogue and the properties each type defines',
  },
  { name: 'tracker-presets', description: 'Tracker configuration presets' },
  { name: 'jobs', description: 'Asynchronous jobs and their status' },
  { name: 'auth', description: 'Authentication, sessions and OAuth' },
  { name: 'webhook', description: 'Inbound telemetry webhooks and outbound webhook subscriptions' },
  { name: 'admin', description: 'Administration; requires the matching role and the admin scope' },
  { name: 'organizations', description: 'Organizations (tenants)' },
  { name: 'partners', description: 'Partner organizations' },
  { name: 'settings', description: 'Organization settings' },
  { name: 'grants', description: 'Access grants between organizations and users' },
  { name: 'event-types', description: 'Event type definitions' },
  { name: 'event-categories', description: 'Event categories' },
  { name: 'branding', description: 'Organization branding' },
  { name: 'presets', description: 'Admin tracker presets' },
  { name: 'api-keys', description: 'API keys: create, list, revoke' },
  { name: 'retention', description: 'Data retention policy' },
  { name: 'health', description: 'Fleet health administration' },
  { name: 'monitoring', description: 'Liveness, readiness and ingest health probes; public' },
  { name: 'audit', description: 'Audit trail' },
  { name: 'sensor-mappings', description: 'Sensor mappings for tracker inputs' },
  { name: 'records', description: 'Notes and change timelines pinned to records' },
];

/**
 * The static half of the swagger `openapi` option. Cast once: the plain
 * literals above are what the OpenAPI 3.0/3.1/3.2 unions all accept, but TS
 * cannot see that through the union.
 */
export const openapiDocument = {
  info: openapiInfo,
  components: { securitySchemes, schemas: problemSchemas },
  security: globalSecurity,
  tags,
} as unknown as FastifyDynamicSwaggerOptions['openapi'];
