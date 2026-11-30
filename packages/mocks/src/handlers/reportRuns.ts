import { CreateReportRunRequestSchema, MAX_DATE_RANGE_DAYS } from '@routly/shared';
import { HttpResponse, http } from 'msw';
import { reportTemplates } from '../analytics';
import { makeReportRun, reportRuns } from '../reportRuns';
import { json, problem, qp } from './support';

export const reportRunHandlers = [
  http.post('*/v1/reports/templates/:id/runs', async ({ params, request }) => {
    const template = reportTemplates.find((row) => row.id === params.id);
    if (!template) return problem(404, 'Report template not found');
    const parsed = CreateReportRunRequestSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return problem(400, 'Invalid report parameters');
    const run = makeReportRun(template, parsed.data);
    const diff = Date.parse(String(run.parameters.to)) - Date.parse(String(run.parameters.from));
    if (diff < 0 || diff > MAX_DATE_RANGE_DAYS * 86_400_000)
      return problem(400, 'Invalid report period');
    reportRuns().unshift(run);
    return json(run, { status: 202 });
  }),
  http.get('*/v1/reports/templates/:id/runs', ({ params, request }) => {
    if (!reportTemplates.some((row) => row.id === params.id))
      return problem(404, 'Report template not found');
    const rows = reportRuns()
      .filter(
        (run) =>
          run.templateId === params.id &&
          (!qp(request, 'status') || run.status === qp(request, 'status')) &&
          (!qp(request, 'trigger') || run.trigger === qp(request, 'trigger'))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    const cursor = qp(request, 'cursor');
    const start = cursor ? rows.findIndex((row) => row.id === cursor) + 1 : 0;
    const limit = Math.min(100, Math.max(1, Number(qp(request, 'limit')) || 20));
    const page = rows.slice(start, start + limit);
    return json({
      data: page.map((run) => ({ ...run, result: null })),
      nextCursor: start + limit < rows.length ? page.at(-1)?.id : null,
    });
  }),
  http.get('*/v1/reports/runs/:runId', ({ params }) => {
    const run = reportRuns().find((row) => row.id === params.runId);
    return run
      ? json({ ...run, result: run.resultRestricted ? null : run.result })
      : problem(404, 'Report run not found');
  }),
  http.get('*/v1/reports/runs/:runId/export', ({ params, request }) => {
    const run = reportRuns().find((row) => row.id === params.runId);
    if (!run) return problem(404, 'Report run not found');
    if (run.resultRestricted) return problem(403, 'You cannot access this report result');
    if (run.resultExpired) return problem(410, 'Report result expired');
    if (!run.result) return problem(409, 'Report result is not available');
    const format = qp(request, 'format') ?? 'xlsx';
    if (!['csv', 'xlsx', 'pdf'].includes(format)) return problem(400, 'Invalid format');
    const contentType =
      format === 'pdf'
        ? 'application/pdf'
        : format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv; charset=utf-8';
    return new HttpResponse(
      format === 'pdf' ? '%PDF-1.4\n% Demo report\n%%EOF' : 'name,rows\nDemo report,1\n',
      {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="report.${format}"`,
        },
      }
    );
  }),
];
