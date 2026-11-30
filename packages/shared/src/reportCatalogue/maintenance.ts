import type { CatalogueTemplate } from './index.js';

export const maintenanceTemplates: CatalogueTemplate[] = [
  {
    id: '00dc636a-942f-5c61-beb7-9c9e2f5b5a98',
    name: 'Maintenance by vehicle',
    description: 'Plans, services and spend for every vehicle over the period.',
    reportType: 'MAINTENANCE',
    rowGroupBy: 'VEHICLE',
    columns: [],
    eventTypes: [],
    defaultPeriod: 'LAST_30_DAYS',
  },
  {
    id: '1b26bcb3-54eb-57f6-bed8-89ee0ab9695d',
    name: 'Maintenance by performer',
    description: 'Who did how much work, and for how much.',
    reportType: 'MAINTENANCE',
    rowGroupBy: 'DRIVER',
    columns: [],
    eventTypes: [],
    defaultPeriod: 'LAST_30_DAYS',
  },
];
