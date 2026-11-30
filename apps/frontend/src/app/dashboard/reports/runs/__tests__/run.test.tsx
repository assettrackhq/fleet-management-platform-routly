import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { getReportTemplates } from '@/lib/api/reportTemplates';
import { createWrapper } from '@/test/utils';
import { TemplateRun } from '../../components/TemplateRun';
import { run } from './fixtures';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));
vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

describe('running a template', () => {
  it('posts chosen dates, polls a queued run to completion and opens a bookmarkable result dialog', async () => {
    const template = (await getReportTemplates()).data[0];
    let reads = 0;
    let parameters: unknown;
    server.use(
      http.post('*/v1/reports/templates/:id/runs', async ({ request }) => {
        parameters = await request.json();
        return HttpResponse.json({ ...run, status: 'QUEUED', result: null }, { status: 202 });
      }),
      http.get('*/v1/reports/runs/:runId', () => {
        reads++;
        return HttpResponse.json(reads < 2 ? { ...run, status: 'RUNNING', result: null } : run);
      })
    );
    render(<TemplateRun template={template} />, { wrapper: createWrapper() });
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    const form = await screen.findByRole('dialog');
    fireEvent.change(within(form).getByLabelText('From'), { target: { value: '2026-09-01' } });
    fireEvent.change(within(form).getByLabelText('To'), { target: { value: '2026-09-07' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Run' }));
    const dialog = await screen.findByRole('dialog', { name: 'Report result' });
    await waitFor(() => expect(within(dialog).getByText('Succeeded')).toBeInTheDocument(), {
      timeout: 4000,
    });
    expect(reads).toBeGreaterThanOrEqual(2);
    expect(parameters).toMatchObject({
      from: new Date('2026-09-01T00:00:00').toISOString(),
      to: new Date('2026-09-07T23:59:59').toISOString(),
    });
    expect(within(dialog).getByRole('link', { name: 'Open in new window' })).toHaveAttribute(
      'href',
      '/dashboard/reports/runs/run-1'
    );
    expect(within(dialog).getByRole('link', { name: 'Open in new window' })).toHaveAttribute(
      'target',
      '_blank'
    );
    expect(within(dialog).getByRole('button', { name: 'CSV' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
