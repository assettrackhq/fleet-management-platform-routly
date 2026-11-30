import { TelemetryProvider as ProviderId } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import type { NormalizedMessage, SensorConfig } from '../../../types/index.js';
import type {
  DeviceLookupKey,
  RawMessage,
  TelemetryProvider,
  WebhookAuthResult,
} from '../types.js';
import { verifyFlespiAuth } from './auth.js';
import { extractFlespiDeviceKey, normalizeFlespiMessage } from './normalizer.js';
import { parseFlespiPayload } from './parser.js';

/**
 * Flespi telemetry provider.
 *
 * Handles the Flespi-specific parts of the telemetry pipeline:
 * - HMAC-SHA256 / IP whitelist / secret header authentication
 * - Flespi JSON payload format (array or { messages: [...] })
 * - Flespi dot-notation field names (position.latitude, engine.ignition.status, etc.)
 * - Device lookup by Flespi device.id and IMEI ident
 */
export class FlespiProvider implements TelemetryProvider {
  readonly id = ProviderId.flespi;
  readonly name = 'Flespi';

  verifyAuth(request: FastifyRequest, secret?: string): WebhookAuthResult | null {
    return verifyFlespiAuth(request, secret);
  }

  parsePayload(body: unknown): RawMessage[] | null {
    return parseFlespiPayload(body);
  }

  extractDeviceKey(raw: RawMessage): DeviceLookupKey {
    return extractFlespiDeviceKey(raw);
  }

  normalize(raw: RawMessage, config: SensorConfig): NormalizedMessage | null {
    return normalizeFlespiMessage(raw, config);
  }
}
