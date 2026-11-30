import type { RuJournal } from '../ru/journal.js';

export const enJournal: RuJournal = {
  journal: {
    title: 'Events',
    loaded: '{{count}} loaded',
    empty: 'Nothing found',
    emptyHint: 'No record matches these filters.',
    loadFailed: 'Could not load the journal',
    columns: {
      begin: 'Start',
      end: 'End',
      duration: 'Duration',
      type: 'Type',
      vehicle: 'Unit',
      driver: 'Driver',
      place: 'Place',
      severity: 'Severity',
      value: 'Value',
      state: 'State',
      notes: 'Notes',
      source: 'Source',
    },
    source: {
      activity: 'Interval',
      event: 'Event',
      alert: 'Alert',
    },
    state: {
      active: 'Ongoing',
      closed: 'Closed',
      alert: {
        NEW: 'Alerted · new',
        ACKNOWLEDGED: 'Alerted · in hand',
        RESOLVED: 'Alerted · resolved',
      },
    },
    filters: {
      type: 'Type',
      allTypes: 'All types',
      eventSetup: 'Event setup',
      systemTypes: 'System',
      source: 'Source',
      allSources: 'All sources',
      severity: 'Severity',
      anySeverity: 'Any severity',
      activeNow: 'Active now',
      period: 'Period',
      clear: 'Clear',
    },
    panel: {
      status: 'Status',
      raisedBy: 'Event',
    },
    value: {
      speed: '{{speed}} km/h at {{limit}}',
      litres: '{{volume}} L',
    },
  },
};
