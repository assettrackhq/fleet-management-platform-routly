import { config } from '../../config/env.js';
/**
 * The only way to accept telemetry without a credential: an explicit
 * development opt-out that is ignored in production.
 */
export function allowUnauthenticatedIngest(): boolean {
  return config.ALLOW_UNAUTHENTICATED_INGEST && config.NODE_ENV !== 'production';
}
