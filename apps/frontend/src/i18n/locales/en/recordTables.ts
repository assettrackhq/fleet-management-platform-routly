import type { RuRecordTables } from '../ru/recordTables.js';

export const enRecordTables: RuRecordTables = {
  recordTables: {
    fuel: {
      viewEvents: 'Events',
      viewSummary: 'Summary',
      views: 'Section view',
      level: 'Level, L',
      levelChange: '{{before}} → {{after}}',
      levelNoSeries: 'No tank level readings around this event',
      location: 'Location',
      volume: 'Volume',
      drainType: 'Drain type',
      drainSudden: 'Sudden',
      drainGradual: 'Gradual',
      countOf: '{{shown}} of {{total}}',
    },
    violations: {
      scoreImpact: 'Score impact',
      pointsLost: 'Points lost',
    },
  },
};
