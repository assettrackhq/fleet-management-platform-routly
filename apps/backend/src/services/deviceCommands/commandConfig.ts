import type {
  FlespiCommandConfig,
  GenericCommandConfig,
  TraccarCommandConfig,
} from 'fleet-telematics-engine';
import { config } from '../../config/env.js';

/** Outbound gateway credentials, read from the environment for the senders. */

/** Null when the deployment has no Flespi token — the usual case. */
export function loadFlespiCommandConfig(): FlespiCommandConfig | null {
  const token = config.FLESPI_TOKEN?.trim();
  return token ? { token } : null;
}

/** Null when the deployment has not configured an outbound Traccar. */
export function loadTraccarCommandConfig(): TraccarCommandConfig | null {
  const url = config.TRACCAR_URL?.trim();
  const token = config.TRACCAR_API_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

/** Null when no outbound URL is configured, which disables the capability. */
export function loadGenericCommandConfig(): GenericCommandConfig | null {
  const url = config.GENERIC_COMMAND_URL?.trim();
  if (!url) return null;
  const secret = config.GENERIC_COMMAND_SECRET?.trim();
  return { url, ...(secret ? { secret } : {}) };
}
