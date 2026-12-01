import type { FlespiEnv, GenericEnv, TraccarEnv } from 'fleet-telematics-ingest';
import { config } from '../../config/env.js';
import { allowUnauthenticatedIngest } from './ingestAuth.js';

/**
 * What the provider adapters read from the environment, as getters so the
 * config is still read when a request arrives, the way the adapters did before
 * they moved into `fleet-telematics-ingest`.
 */

export function flespiEnv(): FlespiEnv {
  return {
    allowUnauthenticatedIngest: allowUnauthenticatedIngest(),
    allowIpBypass: config.ALLOW_FLESPI_IP_BYPASS,
    trustedIps: config.FLESPI_TRUSTED_IPS,
    webhookSecret: config.FLESPI_WEBHOOK_SECRET,
  };
}

export function traccarEnv(): TraccarEnv {
  return {
    allowUnauthenticatedIngest: allowUnauthenticatedIngest(),
    webhookSecret: config.TRACCAR_WEBHOOK_SECRET,
    timeSource: config.TRACCAR_TIME_SOURCE,
    mileageSource: config.TRACCAR_MILEAGE_SOURCE,
    speedUnit: config.TRACCAR_SPEED_UNIT,
  };
}

export function genericEnv(): GenericEnv {
  return {
    allowUnauthenticatedIngest: allowUnauthenticatedIngest(),
    webhookSecret: config.GENERIC_WEBHOOK_SECRET,
    fieldMapping: config.GENERIC_PROVIDER_FIELD_MAPPING,
  };
}
