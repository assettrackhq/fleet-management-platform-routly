import type { RuTripDetection } from '../ru/tripDetection.js';

export const enTripDetection: RuTripDetection = {
  tripDetection: {
    groups: {
      detection: 'Movement detection',
      trips: 'Trips',
      stops: 'Stops and parking',
      quality: 'Data quality',
      sensors: 'Sensors',
    },
    detection: {
      ignition: 'By ignition',
      speed: 'By speed',
      gps: 'By GPS distance',
    },
    detectionHint:
      'At least one. Ignition opens a trip on its own; speed and GPS decide whether the unit is moving.',
    fields: {
      speedThreshold: 'Min moving speed',
      minTripDurationMs: 'Min trip duration',
      minTripDistanceKm: 'Min trip distance',
      minMovingMs: 'Min time moving',
      idleTimeoutMs: 'Min parking time',
      ignitionOffGraceMs: 'Min stop time',
      maxGapMs: 'Max gap between messages',
      maxValidSpeedKmh: 'Max speed of a valid point',
      ignitionSensor: 'Ignition sensor',
      privateSensor: 'Private-use sensor',
    },
    hints: {
      idleTimeoutMs: 'A stop longer than this ends the trip.',
      ignitionOffGraceMs: 'A stop with the ignition off ends the trip once it lasts this long.',
      maxGapMs: 'A longer silence splits the trip. 0 never splits.',
      maxValidSpeedKmh: 'A point only reachable faster than this is dropped. 0 keeps every point.',
      privateSensor: 'When the sensor is on for most of a trip, the trip is private.',
    },
    units: {
      kmh: 'km/h',
      s: 's',
      m: 'm',
      min: 'min',
    },
    off: 'off',
    channelIgnition: 'Ignition channel',
    noPrivate: 'None',
    unpowered: 'A trailer has no engine: its trips are detected by movement only.',
    noSensors: 'This unit has no switch sensors to choose from.',
    eventSetup: {
      name: 'Trip',
      description: 'System type: trips come from detection settings, not from a rule.',
      where: 'Detection settings',
    },
  },
  profileInheritance: {
    source: {
      SYSTEM: 'system',
      ORGANIZATION: 'organisation',
      GROUP: 'group “{{name}}”',
      VEHICLE: 'unit',
    },
    own: {
      ORGANIZATION: 'this organisation',
      GROUP: 'this group',
      VEHICLE: 'this unit',
    },
    effective: 'In effect: {{value}} · {{source}}',
    useInherited: {
      ORGANIZATION: 'Use system defaults',
      GROUP: 'Use organisation settings',
      VEHICLE: 'Use fleet settings',
    },
    resetToInherited: 'Reset to inherited',
    customised_one: 'Changed here: {{count}}',
    customised_few: 'Changed here: {{count}}',
    customised_many: 'Changed here: {{count}}',
    customised_other: 'Changed here: {{count}}',
    inheritsAll: 'Every value is inherited',
  },
};
