import { ReportRunListResponseSchema, ReportRunSchema } from '@routly/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reportTemplates } from '../analytics';
import { server } from '../node.js';

const base = 'http://demo.test/v1';
beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo report run contract', () => {
  it('lists historical states and delivers an immediate run and timeline entry', async () => {
    const id = reportTemplates[0].id;
    const list = await fetch(`${base}/reports/templates/${id}/runs`);
    const history = ReportRunListResponseSchema.parse(await list.json());
    expect(history.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          trigger: 'SCHEDULE',
          deliveries: expect.arrayContaining([expect.objectContaining({ status: 'SENT' })]),
        }),
        expect.objectContaining({ resultExpired: true }),
        expect.objectContaining({ status: 'FAILED' }),
      ])
    );
    const expired = history.data.find((row) => row.resultExpired)!;
    expect((await fetch(`${base}/reports/runs/${expired.id}/export?format=csv`)).status).toBe(410);
    const created = await fetch(`${base}/reports/templates/${id}/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(created.status).toBe(202);
    const run = ReportRunSchema.parse(await created.json());
    expect(run.status).toBe('SUCCEEDED');
    expect(run.rowCount).toBe(run.result?.rows.length);
    const detail = ReportRunSchema.parse(
      await (await fetch(`${base}/reports/runs/${run.id}`)).json()
    );
    expect(detail.parameters).toEqual(run.parameters);
    const timeline = (await (
      await fetch(`${base}/records/report-template/${id}/timeline?kind=runs`)
    ).json()) as { data: { runId: string }[] };
    expect(timeline.data.some((item) => item.runId === run.id)).toBe(true);
    const file = await fetch(`${base}/reports/runs/${run.id}/export?format=pdf`);
    expect(file.headers.get('content-type')).toBe('application/pdf');
  });
});
