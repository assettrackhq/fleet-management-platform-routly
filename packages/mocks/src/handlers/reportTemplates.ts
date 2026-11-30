import { type ReportTemplate, ReportTemplateSchema } from '@routly/shared';
import { HttpResponse, http } from 'msw';
import { reportTemplates } from '../analytics';
import { DEMO_USER } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { recordChange } from './changes';
import { reportRunHandlers } from './reportRuns';
import { json, problem, qp } from './support';

const owner = { name: DEMO_USER.name, email: DEMO_USER.email };
let nextId = 0;
const find = (id: unknown) => reportTemplates.find((row) => row.id === String(id));

function scheduleLabel(schedule: string | null): string | null {
  if (!schedule) return null;
  const [frequency, day, hour, minute] = schedule.split(':');
  if (frequency === 'daily') return `Every day at ${day}:${hour}`;
  if (frequency === 'weekly') {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return `Every ${days[Number(day) - 1]} at ${hour}:${minute}`;
  }
  return `On day ${day} of each month at ${hour}:${minute}`;
}

function valid(row: ReportTemplate): boolean {
  if (
    row.recipients.length > 20 ||
    row.recipients.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    return false;
  if (
    row.schedule &&
    !/^(daily:([01]\d|2[0-3]):[0-5]\d|weekly:[1-7]:([01]\d|2[0-3]):[0-5]\d|monthly:([1-9]|[12]\d|3[01]):([01]\d|2[0-3]):[0-5]\d)$/.test(
      row.schedule
    )
  )
    return false;
  return row.config.reportType === row.reportType && row.config.rowGroupBy === row.rowGroupBy;
}

async function readRow(request: Request, existing?: ReportTemplate) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const stamp = new Date().toISOString();
  const parsed = ReportTemplateSchema.safeParse({
    description: null,
    defaultPeriod: null,
    schedule: null,
    recipients: [],
    lastRunAt: null,
    lastStatus: null,
    lastError: null,
    ...existing,
    ...body,
    id: existing?.id ?? fixtureUuid(`tpl_created_${++nextId}`),
    owner,
    isDefault: false,
    canEdit: true,
    canChangeDelivery: true,
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
    scheduleLabel: null,
  });
  if (!parsed.success || !valid(parsed.data)) return null;
  return { ...parsed.data, scheduleLabel: scheduleLabel(parsed.data.schedule) };
}

export const reportTemplateHandlers = [
  ...reportRunHandlers,
  http.get('*/v1/reports/templates', ({ request }) => {
    const type = qp(request, 'reportType');
    const rows = reportTemplates.filter((row) => !type || row.reportType === type);
    return json({ data: rows, count: rows.length, organizationTimeZone: 'Europe/Warsaw' });
  }),
  http.get('*/v1/reports/templates/:id', ({ params }) => {
    const row = find(params.id);
    return row ? json(row) : problem(404, 'Report template not found');
  }),
  http.post('*/v1/reports/templates', async ({ request }) => {
    const row = await readRow(request);
    if (!row) return problem(400, 'Invalid report template');
    reportTemplates.push(row);
    recordChange('report-template', row.id, {}, { name: row.name });
    return json(row, { status: 201 });
  }),
  http.patch('*/v1/reports/templates/:id', async ({ request, params }) => {
    const existing = find(params.id);
    if (!existing) return problem(404, 'Report template not found');
    if (existing.isDefault) return problem(403, 'System templates are read-only');
    const row = await readRow(request, existing);
    if (!row) return problem(400, 'Invalid report template');
    recordChange('report-template', row.id, existing, row);
    Object.assign(existing, row);
    return json(existing);
  }),
  http.delete('*/v1/reports/templates/:id', ({ params }) => {
    const row = find(params.id);
    if (!row) return problem(404, 'Report template not found');
    if (row.isDefault) return problem(403, 'System templates are read-only');
    recordChange('report-template', row.id, row, { deleted: true });
    reportTemplates.splice(reportTemplates.indexOf(row), 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('*/v1/reports/templates/:id/duplicate', ({ params }) => {
    const source = find(params.id);
    if (!source) return problem(404, 'Report template not found');
    const stamp = new Date().toISOString();
    const row: ReportTemplate = {
      ...structuredClone(source),
      id: fixtureUuid(`tpl_created_${++nextId}`),
      name: `${source.name} (copy)`.slice(0, 120),
      owner,
      isDefault: false,
      canEdit: true,
      canChangeDelivery: true,
      schedule: null,
      scheduleLabel: null,
      recipients: [],
      lastRunAt: null,
      lastStatus: null,
      lastError: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
    reportTemplates.push(row);
    recordChange('report-template', row.id, {}, { sourceId: source.id });
    return json(row, { status: 201 });
  }),
];
