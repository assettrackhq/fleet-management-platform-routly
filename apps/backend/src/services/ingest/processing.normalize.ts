import type { FastifyInstance } from 'fastify';
import type { MessageContext } from 'fleet-telematics-analytics';
import type { RawMessage, TelemetryProvider } from 'fleet-telematics-ingest';
import { normalizerService } from 'fleet-telematics-ingest';
import { config as envConfig } from '../../config/env.js';
import type { NormalizedMessage } from '../../types/index.js';
import { applyChannelRules } from '../sensors/unit/index.js';
import { sumFuelTanks } from './deviceFuel.js';
import { readTripSignals } from './deviceTrip.js';
import type { DeviceIndexEntry } from './index.js';

/**
 * Turning what a provider posted into messages the calculators can run on.
 *
 * Split out of `processing.ts` when that file passed the size limit: the
 * pipeline there orchestrates, this decides what each raw message means.
 */

export type { DeviceIndex } from './normalizationHelpers.js';

import {
  type DeviceIndex,
  preDeduplicateMessages,
  resolveSensorConfig,
} from './normalizationHelpers.js';

const reportedUnknownDevices = new Set<string>();

/** Normalize raw messages and build contexts. Returns full list + deduplicated list for storage. */
export function normalizeMessages(
  fastify: FastifyInstance,
  messages: RawMessage[],
  deviceIndex: DeviceIndex,
  provider: TelemetryProvider
) {
  const uniqueMessages = preDeduplicateMessages(messages, provider);

  const normalizedMessages: NormalizedMessage[] = [];
  const contextsByDevice = new Map<string, MessageContext[]>();
  const deviceKeys = new Set<string>();
  let errorCount = 0;
  let unmatchedCount = 0;

  // What the provider is actually sending, named. A sensor mapping points at
  // field names, so when a stream is reconfigured the fields simply stop
  // resolving and every value they fed becomes null — silently. Without this
  // line there is no way to see which names have replaced them.
  //
  // Off unless asked for, one line per batch, names only — the values are
  // telemetry and do not belong in a log.
  if (envConfig.LOG_RAW_FIELDS && uniqueMessages.length > 0) {
    const sample = uniqueMessages[0] as Record<string, unknown>;
    fastify.log.info({ fields: Object.keys(sample).sort() }, 'Raw provider fields');

    // Names alone do not say which of `din`, `ain.2` or `custom.lls_lvl_add1`
    // carries ignition and which carries fuel — that needs the values, read
    // against speed. Only these candidates, never position: a coordinate in a
    // log is a person's location, a tank level is not.
    if (envConfig.LOG_RAW_VALUES) {
      const candidates = Object.fromEntries(
        Object.entries(sample).filter(
          ([key]) => !key.startsWith('position.') && !key.startsWith('gsm.') && key !== 'ident'
        )
      );
      fastify.log.info({ candidates, speed: sample['position.speed'] }, 'Raw provider values');
    }
  }

  for (const rawMessage of uniqueMessages) {
    try {
      const lookupKey = provider.extractDeviceKey(rawMessage);
      const deviceId = lookupKey.providerDeviceId ? String(lookupKey.providerDeviceId) : undefined;
      const ident = lookupKey.ident;

      let deviceEntry: DeviceIndexEntry | undefined;
      if (deviceId) {
        deviceEntry = deviceIndex.byDeviceId.get(deviceId);
      }
      if (!deviceEntry && ident) {
        deviceEntry = deviceIndex.byIdent.get(ident);
      }

      // Configure the normalizer service for this device (used by Flespi provider)
      if (deviceEntry?.channelConfig) {
        const overrides = {
          fuelTankVolume: deviceEntry.fuelTankVolume,
          initialMileage: deviceEntry.initialMileage,
        };
        if (deviceId) {
          normalizerService.setDeviceConfig(deviceId, deviceEntry.channelConfig, overrides);
        }
        if (deviceEntry.ident) {
          normalizerService.setIdentConfig(deviceEntry.ident, deviceEntry.channelConfig, overrides);
        }
      }

      // A vehicle with no sensor mapping must not get `{}`: the normalizer
      // returns null for every field whose config is absent — so speed,
      // ignition, fuel, mileage and voltages would all be silently dropped and
      // only coordinates would survive. With nothing but positions there are no
      // trips, no idle, no speeding and no fuel events at all. Fall back to the standard
      // Flespi field mapping instead of an empty object.
      const config = resolveSensorConfig(deviceEntry);
      const normalized = provider.normalize(rawMessage, config);
      if (!normalized) continue;
      applyChannelRules(normalized, deviceEntry?.rules, deviceEntry?.definitions);
      if (deviceEntry?.fuelTanks) {
        sumFuelTanks(normalized, deviceEntry.fuelTanks, deviceEntry.definitions);
      }

      normalizedMessages.push(normalized);

      const vehicleId = deviceEntry?.vehicleId;
      const organizationId = deviceEntry?.organizationId;
      if (vehicleId && organizationId) {
        const deviceKey =
          normalized.deviceId !== undefined
            ? String(normalized.deviceId)
            : normalized.ident
              ? `ident:${normalized.ident}`
              : 'unknown';
        deviceKeys.add(deviceKey);
        const contexts = contextsByDevice.get(deviceKey) ?? [];
        contexts.push({
          message: normalized,
          vehicleId,
          organizationId,
          deviceKey,
          speedLimit: deviceEntry?.speedLimit,
          ...(deviceEntry?.fuel ? { fuelProfile: deviceEntry.fuel } : {}),
          ...(deviceEntry?.trip ? { tripProfile: deviceEntry.trip } : {}),
          ...(deviceEntry?.tripSensors
            ? {
                tripSignals: readTripSignals(
                  normalized,
                  deviceEntry.tripSensors,
                  deviceEntry.definitions
                ),
              }
            : {}),
        });
        contextsByDevice.set(deviceKey, contexts);
      } else {
        unmatchedCount++;
        const unknownKey = ident ?? deviceId ?? 'unidentified';
        if (!reportedUnknownDevices.has(unknownKey)) {
          reportedUnknownDevices.add(unknownKey);
          fastify.log.warn(
            {
              ident: unknownKey,
              knownVehicles: deviceIndex.byIdent.size + deviceIndex.byDeviceId.size,
              unknownDevicesSoFar: reportedUnknownDevices.size,
            },
            'Telemetry from a device with no vehicle — it is stored, but nothing is calculated for it'
          );
        }
      }
    } catch (error) {
      errorCount++;
      fastify.log.warn({ err: error }, 'Failed to normalize message');
    }
  }

  const sortedContexts: MessageContext[] = [];
  for (const contexts of contextsByDevice.values()) {
    contexts.sort((a, b) => a.message.timestamp.getTime() - b.message.timestamp.getTime());
    sortedContexts.push(...contexts);
  }

  return {
    normalizedMessages,
    messageContexts: sortedContexts,
    deviceKeys,
    errorCount,
    unmatchedCount,
  };
}
