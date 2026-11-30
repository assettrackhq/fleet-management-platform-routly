/** Provider identifiers supported by ingest and outbound command adapters. */
export const TelemetryProviders = {
  flespi: 'flespi',
  traccar: 'traccar',
  generic: 'generic',
} as const;

export type TelemetryProviderId = (typeof TelemetryProviders)[keyof typeof TelemetryProviders];
