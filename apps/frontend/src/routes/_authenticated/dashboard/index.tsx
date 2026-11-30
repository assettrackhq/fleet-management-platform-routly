import { createFileRoute } from '@tanstack/react-router';
import { DRILL_SECTIONS } from '@/app/dashboard/drillSearch';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/')({
  validateSearch: searchSchema({
    // `overview` and `byDriver` are the retired names; they still open the
    // right view rather than dropping the reader on the default.
    view: urlField.renamed(['map', 'units', 'drivers'] as const, {
      overview: 'units',
      byDriver: 'drivers',
    }),
    search: urlField.text(),
    status: urlField.oneOf(['all', 'moving', 'idle', 'stopped', 'offline']),
    group: urlField.text(),
    sort: urlField.text(),
    dir: urlField.oneOf(['asc', 'desc']),
    page: urlField.page(),
    // The unit picked on the map view — by a row click, or by a vehicle's page
    // sending someone here.
    vehicle: urlField.text(),
    // The record the side panel opens. Set by row click, not by navigation.
    record: urlField.text(),
    // The panel tab next to it. Unknown tabs fall back to Home in the panel.
    tab: urlField.text(),
    // The map view's drill-down into the picked unit: a category of its unit
    // panel, the row open in it, the day it reads, and the Events type filter.
    section: urlField.oneOf(DRILL_SECTIONS),
    item: urlField.text(),
    day: urlField.date(),
    eventType: urlField.text(),
  }),
});
