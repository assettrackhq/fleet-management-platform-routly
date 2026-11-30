import { createFileRoute } from '@tanstack/react-router';
import { FUEL_EVENT_SORTS } from '@/app/dashboard/fuel/events/fuelEventSorts';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/fuel/')({
  validateSearch: searchSchema({
    // The section opens on its events; the KPIs and charts are the summary view.
    view: urlField.oneOf(['events', 'summary']),
    from: urlField.date(),
    to: urlField.date(),
    vehicleId: urlField.text(),
    groupId: urlField.text(),
    driverId: urlField.text(),
    // Summary view.
    groupBy: urlField.oneOf(['vehicle', 'driver', 'group', 'date']),
    // Events view.
    type: urlField.text(),
    minVolume: urlField.count(),
    suddenOnly: urlField.flag(),
    sort: urlField.oneOf(FUEL_EVENT_SORTS),
    dir: urlField.oneOf(['asc', 'desc']),
    page: urlField.page(),
    // The event the side panel opens, and the panel tab next to it.
    record: urlField.text(),
    tab: urlField.text(),
  }),
});
