import { ReportResponseSchema, type ReportRun, type ReportTemplate } from '@routly/shared';
import { reportTemplates } from './analytics';
import { DEMO_USER } from './data';
import { fixtureUuid } from './fixtureUuid';
import { generateReportResponse } from './reports';

let sequence = 0;
export function makeReportRun(
  template: ReportTemplate,
  parameters: Record<string, unknown> = {},
  daysAgo = 0
): ReportRun {
  const at = new Date(Date.now() - daysAgo * 86_400_000);
  const days =
    template.defaultPeriod === 'LAST_30_DAYS'
      ? 30
      : template.defaultPeriod === 'LAST_7_DAYS'
        ? 7
        : 1;
  const body = {
    ...template.config,
    reportType: template.reportType,
    rowGroupBy: template.rowGroupBy,
    from: new Date(at.getTime() - days * 86_400_000).toISOString(),
    to: at.toISOString(),
    ...parameters,
  };
  const result = ReportResponseSchema.parse(generateReportResponse(body));
  return {
    id: fixtureUuid(`demo_run_${++sequence}`),
    organizationId: DEMO_USER.organizationId,
    templateId: template.id,
    templateName: template.name,
    trigger: 'MANUAL',
    requestedById: DEMO_USER.id,
    requestedBy: { name: DEMO_USER.name, email: DEMO_USER.email },
    parameters: body,
    status: 'SUCCEEDED',
    startedAt: at.toISOString(),
    finishedAt: new Date(at.getTime() + 1200).toISOString(),
    rowCount: result.rows.length,
    error: null,
    result,
    resultExpiresAt: new Date(at.getTime() + 7 * 86_400_000).toISOString(),
    resultExpired: daysAgo >= 7,
    resultRestricted: false,
    createdAt: at.toISOString(),
    deliveries: [],
  };
}

let runs: ReportRun[] | undefined;

/**
 * The seeded run history, built when a report screen first asks. Generating a
 * full report body for each template at module load cost about 0.5 s at 4x CPU
 * on every demo start, whichever page the visitor opened. Runs made since (the
 * handlers unshift onto this array) are kept.
 */
export function reportRuns(): ReportRun[] {
  runs ??= seedRuns();
  return runs;
}

const seedRuns = (): ReportRun[] =>
  reportTemplates.flatMap((template) => {
    const manual = makeReportRun(template, {}, 1);
    const scheduled = makeReportRun(template, {}, 2);
    scheduled.trigger = 'SCHEDULE';
    scheduled.deliveries = ['ops@example.com', 'dispatch@example.com'].map((recipient, index) => ({
      id: fixtureUuid(`${scheduled.id}_delivery_${index}`),
      runId: scheduled.id,
      recipient,
      status: index === 0 ? 'SENT' : 'FAILED',
      error: index === 0 ? null : 'Mailbox unavailable',
      sentAt: index === 0 ? scheduled.finishedAt : null,
    }));
    const expired = makeReportRun(template, {}, 9);
    expired.result = null;
    const failed = makeReportRun(template, {}, 3);
    Object.assign(failed, {
      status: 'FAILED',
      error: 'Demo report generation failed',
      result: null,
      resultExpiresAt: null,
      rowCount: null,
    });
    return [manual, scheduled, expired, failed];
  });

export function reportRunTimeline(templateId: string) {
  return reportRuns()
    .filter((run) => run.templateId === templateId)
    .map((run) => ({
      id: `runs:${run.id}`,
      kind: 'runs',
      at: run.createdAt,
      runId: run.id,
      requestedBy: run.requestedBy,
      actor: {
        type: run.trigger === 'SCHEDULE' ? 'SYSTEM' : run.trigger === 'API' ? 'API_KEY' : 'USER',
        name: run.requestedBy?.name ?? run.requestedBy?.email ?? null,
      },
      summary: `${run.trigger} report run · ${run.status}`,
      status: run.status,
      trigger: run.trigger,
      durationMs:
        run.startedAt && run.finishedAt
          ? Date.parse(run.finishedAt) - Date.parse(run.startedAt)
          : null,
    }));
}
