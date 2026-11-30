import { Counter, Gauge, Histogram, Registry } from '@prometheus-io/client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
const httpRequestsTotal = new Counter({
  name: 'routly_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDuration = new Histogram({
  name: 'routly_http_request_duration_ms',
  help: 'HTTP request duration in milliseconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000],
  registers: [register],
});

// Webhook-specific metrics
const webhookMessagesTotal = new Counter({
  name: 'routly_webhook_messages_total',
  help: 'Total telemetry messages received via webhook',
  registers: [register],
});

const webhookMessagesStored = new Counter({
  name: 'routly_webhook_messages_stored_total',
  help: 'Total telemetry messages stored to ClickHouse',
  registers: [register],
});

/**
 * Telemetry that arrived from a device with no vehicle behind it. It is stored
 * and counted as processed, but no calculator ever runs on it — so this rising
 * against `routly_webhook_messages_total` means the fleet is under-registered,
 * not that ingest is unhealthy.
 */
const webhookMessagesUnmatched = new Counter({
  name: 'routly_webhook_messages_unmatched_total',
  help: 'Telemetry messages whose device matches no vehicle, so nothing is calculated',
  registers: [register],
});

const webhookEventsGenerated = new Counter({
  name: 'routly_webhook_events_generated_total',
  help: 'Total events generated from webhook data',
  labelNames: ['type'],
  registers: [register],
});

const webhookProcessingDuration = new Histogram({
  name: 'routly_webhook_processing_duration_ms',
  help: 'Webhook batch processing duration in milliseconds',
  buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
  registers: [register],
});

const webhookErrors = new Counter({
  name: 'routly_webhook_errors_total',
  help: 'Total webhook processing errors',
  labelNames: ['stage'],
  registers: [register],
});

// Rate limit metrics
const rateLimitExceeded = new Counter({
  name: 'routly_rate_limit_exceeded_total',
  help: 'Total rate limit exceeded responses',
  labelNames: ['route_type'],
  registers: [register],
});

// Active connections gauge
const activeConnections = new Gauge({
  name: 'routly_active_connections',
  help: 'Number of active HTTP connections',
  registers: [register],
});

/**
 * Metrics interface for use throughout the application
 */
export interface AppMetrics {
  // HTTP metrics
  incHttpRequests(method: string, route: string, statusCode: number): void;
  observeHttpDuration(method: string, route: string, statusCode: number, durationMs: number): void;
  // Webhook metrics
  incWebhookMessages(count: number): void;
  incWebhookStored(count: number): void;
  /** Messages from devices with no vehicle: stored, never calculated. */
  incWebhookUnmatched(count: number): void;
  incWebhookEvents(type: string, count: number): void;
  observeWebhookDuration(durationMs: number): void;
  incWebhookErrors(stage: string): void;
  // Rate limit
  incRateLimitExceeded(routeType: string): void;
  // Connections
  incActiveConnections(): void;
  decActiveConnections(): void;
}

/**
 * Normalize route path for metrics labels
 * Replaces dynamic segments like /v1/vehicles/abc123 -> /v1/vehicles/:id
 */
function normalizeRoute(url: string): string {
  const path = url.split('?')[0];
  // Collapse database UUIDs and legacy identifiers into one route label.
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi, '/:id')
    .replace(/\/[a-z0-9]{25}(?:\/|$)/gi, '/:id/')
    .replace(/\/[0-9]+(?:\/|$)/g, '/:id/')
    .replace(/\/$/, '');
}

export function createAppMetrics(): AppMetrics {
  return {
    incHttpRequests(method, route, statusCode) {
      httpRequestsTotal.inc({
        method,
        route: normalizeRoute(route),
        status_code: String(statusCode),
      });
    },
    observeHttpDuration(method, route, statusCode, durationMs) {
      httpRequestDuration.observe(
        { method, route: normalizeRoute(route), status_code: String(statusCode) },
        durationMs
      );
    },
    incWebhookMessages(count) {
      webhookMessagesTotal.inc(count);
    },
    incWebhookStored(count) {
      webhookMessagesStored.inc(count);
    },
    incWebhookUnmatched(count) {
      webhookMessagesUnmatched.inc(count);
    },
    incWebhookEvents(type, count) {
      webhookEventsGenerated.inc({ type }, count);
    },
    observeWebhookDuration(durationMs) {
      webhookProcessingDuration.observe(durationMs);
    },
    incWebhookErrors(stage) {
      webhookErrors.inc({ stage });
    },
    incRateLimitExceeded(routeType) {
      rateLimitExceeded.inc({ route_type: routeType });
    },
    incActiveConnections() {
      activeConnections.inc();
    },
    decActiveConnections() {
      activeConnections.dec();
    },
  };
}
