import { describe, expect, it } from 'vitest';
import { fuelKeys } from '@/hooks/useFuel';
import { tripKeys } from '@/hooks/useTrips';
import { vehicleKeys } from '@/hooks/useVehicles';
import {
  driverAssignmentKeys,
  fleetLiveKeys,
  moduleKeys,
  recordTimelineKeys,
  reportRunKeys,
} from './queryKeys';

// The factories replaced hand-written literals; an invalidation only reaches a
// query when the arrays still share their prefix, so the shapes are pinned.
describe('query keys', () => {
  it('keeps the arrays the literals spelled', () => {
    expect(fleetLiveKeys.list({ groupId: 'g' })).toEqual(['fleet', 'live', { groupId: 'g' }]);
    expect(recordTimelineKeys.list('trip', 't1')).toEqual(['record-timeline', 'trip', 't1', 'all']);
    expect(recordTimelineKeys.eventType()).toEqual(['record-timeline', 'event-type']);
    expect(reportRunKeys.latest('r1')).toEqual(['report-runs', 'latest', 'r1']);
    expect(moduleKeys.all).toEqual(['settings', 'modules']);
    expect(driverAssignmentKeys.list({ page: 1 })).toEqual(['driver-assignments', { page: 1 }]);
    expect(vehicleKeys.track('v1', { from: 'a', to: 'b' })).toEqual([
      'vehicles',
      'detail',
      'v1',
      'track',
      'a',
      'b',
    ]);
    expect(tripKeys.summary({ x: 1 })).toEqual(['trips', 'summary', { x: 1 }]);
    expect(fuelKeys.all).toEqual(['fuel']);
  });

  it('lets a list invalidation reach what hangs under it', () => {
    expect(tripKeys.infinite({}).slice(0, 2)).toEqual(tripKeys.lists());
    expect(recordTimelineKeys.list('trip', 't1').slice(0, 1)).toEqual(recordTimelineKeys.all);
  });
});
