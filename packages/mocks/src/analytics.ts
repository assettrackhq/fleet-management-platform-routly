import { REPORT_TEMPLATE_CATALOGUE, type ReportTemplate } from '@routly/shared';
import { DEMO_USER } from './data';
import { fixtureUuid } from './fixtureUuid';

const stamp = '2026-10-01T08:00:00.000Z';
const system: ReportTemplate[] = REPORT_TEMPLATE_CATALOGUE.map((template) => ({
  ...template,
  isDefault: true,
  canEdit: false,
  canChangeDelivery: false,
  config: {
    reportType: template.reportType,
    rowGroupBy: template.rowGroupBy,
    eventTypes: template.eventTypes,
    columns: template.columns,
  },
  owner: null,
  schedule: null,
  scheduleLabel: null,
  recipients: [],
  lastRunAt: null,
  lastStatus: null,
  lastError: null,
  createdAt: stamp,
  updatedAt: stamp,
}));

/** The catalogue plus organisation templates; edits persist for this demo session. */
export const reportTemplates: ReportTemplate[] = [
  ...system,
  ...['Weekly fleet summary', 'Monthly safety review', 'Daily maintenance'].map((name, index) => ({
    ...system[index],
    id: fixtureUuid(`tpl_demo_${index}`),
    name,
    isDefault: false,
    canEdit: true,
    canChangeDelivery: true,
    owner: { name: DEMO_USER.name, email: DEMO_USER.email },
    schedule: ['weekly:1:06:00', 'monthly:1:09:00', 'daily:07:00'][index],
    scheduleLabel: [
      'Every Monday at 06:00',
      'On day 1 of each month at 09:00',
      'Every day at 07:00',
    ][index],
    recipients: ['ops@routly.app'],
    lastRunAt: stamp,
    lastStatus: 'sent',
  })),
];
