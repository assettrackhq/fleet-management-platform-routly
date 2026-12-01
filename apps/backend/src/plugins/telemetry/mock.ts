import {
  fuelBucketKey,
  type IntervalStats,
  type SeriesBucket,
  type TelemetryMessage,
  type TelemetryRow,
  type TelemetryStats,
  type TelemetryStore,
  type TrackOptions,
  type TrackPoint,
} from 'fleet-telematics-engine';

export function createMockTelemetryStore(): TelemetryStore {
  return {
    async getFuelBuckets() {
      return [];
    },
    async getDeviceActivity() {
      return [];
    },
    fuelBucketKey: (day, bucket) => fuelBucketKey(day, bucket, true),
    async insert() {},
    async insertBatch() {},
    messageToRow() {
      return {};
    },
    async getLatestPositionByIdent(): Promise<TelemetryRow | null> {
      return null;
    },
    async getLatestPositionsByIdentBulk(): Promise<Map<string, TelemetryRow>> {
      return new Map();
    },
    async getRange(): Promise<TelemetryRow[]> {
      return [];
    },
    async getMessagesByIdent(): Promise<TelemetryMessage[]> {
      return [];
    },
    async getSeriesByIdent(): Promise<SeriesBucket[]> {
      return [];
    },
    async getIntervalStatsByIdent(): Promise<Map<string, IntervalStats>> {
      return new Map();
    },
    async getStatsByIdent(): Promise<TelemetryStats | null> {
      return null;
    },
    async getStatsByIdentBulk(): Promise<Map<string, TelemetryStats>> {
      return new Map();
    },
    async getTrackByIdent(
      _ident: string,
      _from: Date,
      _to: Date,
      _options?: TrackOptions
    ): Promise<TrackPoint[]> {
      return [];
    },
  };
}
