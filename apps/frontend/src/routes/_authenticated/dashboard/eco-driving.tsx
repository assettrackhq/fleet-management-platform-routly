import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/eco-driving')({
  validateSearch: searchSchema({
    from: urlField.date(),
    to: urlField.date(),
    vehicleIds: urlField.list(),
    driverIds: urlField.list(),
    // The ranking's criteria and the violations filter are separate keys: a
    // criterion picked on the violations tab must not rescore the ranking.
    criteria: urlField.list(),
    vcriteria: urlField.list(),
    severity: urlField.list(),
    minValue: urlField.text(),
    tab: urlField.oneOf(['violations', 'drivers', 'vehicles', 'efficiency']),
    // The violation, driver or vehicle open in the side panel, and the panel's
    // own tab — `tab` is the page's.
    record: urlField.text(),
    panel: urlField.text(),
  }),
});
