import { DEFAULT_SENSOR_CONFIG } from '../../constants/trackerPresets.js';
import type { SensorConfig } from '../../types/index.js';
import type { RawMessage, TelemetryProvider } from '../telemetry-providers/types.js';
import type { DeviceIndexEntry } from './index.js';

/** Known units use their resolved config, including empty own lists; unmatched devices use defaults. */
export function resolveSensorConfig(entry: DeviceIndexEntry | undefined): SensorConfig {
  return entry?.channelConfig ?? DEFAULT_SENSOR_CONFIG;
}

export type DeviceIndex = {
  byDeviceId: Map<string, DeviceIndexEntry>;
  byIdent: Map<string, DeviceIndexEntry>;
};

/** Pre-deduplicate raw messages by (ident, timestamp). Prefer ignition=true on conflicts. */
export function preDeduplicateMessages(
  messages: RawMessage[],
  provider: TelemetryProvider
): RawMessage[] {
  const byKey = new Map<string, RawMessage>();

  for (const msg of messages) {
    const key = provider.extractDeviceKey(msg);
    const ident = key.ident ?? key.providerDeviceId ?? 'unknown';
    const ts = msg.timestamp ?? msg['server.timestamp'] ?? 0;
    const dedupeKey = `${ident}:${ts}`;

    const existing = byKey.get(dedupeKey);
    if (!existing) {
      byKey.set(dedupeKey, msg);
    } else {
      // Prefer message with ignition=true (more informative state)
      const existingIgn = existing['engine.ignition.status'] ?? existing.ignition;
      const currentIgn = msg['engine.ignition.status'] ?? msg.ignition;
      if (currentIgn === true && existingIgn !== true) {
        byKey.set(dedupeKey, msg);
      }
    }
  }

  return Array.from(byKey.values());
}
