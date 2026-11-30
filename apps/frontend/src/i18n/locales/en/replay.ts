import type { RuReplay } from '../ru/replay.js';

export const enReplay: RuReplay = {
  replay: {
    sheetHandle: 'Resize sheet: {{name}}',
    sheetpeek: 'Collapsed',
    sheethalf: 'Half height',
    sheetfull: 'Expanded',
    vehicleCount_one: '{{count}} vehicle',
    vehicleCount_few: '{{count}} vehicles',
    vehicleCount_many: '{{count}} vehicles',
    vehicleCount_other: '{{count}} vehicles',
    eventCount_one: '{{count}} event',
    eventCount_few: '{{count}} events',
    eventCount_many: '{{count}} events',
    eventCount_other: '{{count}} events',
    backToVehicles: 'Back to vehicle list',
    tripDetails: 'Back to trip details',
    openReplay: 'Open replay',
    timeline: 'Playback position',
    noEvents: 'No events in this window',
    eventsLoading: 'Loading events…',
    eventsFailed: 'Could not load events',
    mapTab: 'Map',
    loading: 'Loading the track…',
    loadFailed: 'Could not load the track',
    ongoing: 'Still going',
    severity: 'Severity',
    coordinates: 'Coordinates',
    emptyTitle: 'No track in this window',
    emptyHint:
      'The unit sent no positions from {{from}} to {{to}}: it was offline, or its tracker was off.',
    singleTitle: 'Only one position in this window',
    singleHint:
      'One point is not a route: the unit stood still, or reported too rarely to draw one.',
    noTrackerTitle: 'No tracker linked',
    noTrackerHint: 'Link a tracker to the unit and its track starts recording.',
    mapUnavailableTitle: 'Map unavailable on this device',
    mapUnavailableHint:
      'This browser could not start the map (WebGL is off or unsupported). The track is recorded; open it on another device.',
  },
};
