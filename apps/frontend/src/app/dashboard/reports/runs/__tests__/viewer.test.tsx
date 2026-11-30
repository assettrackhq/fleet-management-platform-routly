import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { ResultTable } from '../ResultTable';
import { RunViewer } from '../RunViewer';
import { result, run } from './fixtures';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
const preferences = vi.hoisted(() => ({ columns: [] as string[] }));
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: preferences.columns, setColumns: vi.fn() }),
}));
beforeEach(() => {
  preferences.columns = [];
});
afterEach(() => vi.unstubAllGlobals());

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

describe('stored report viewer', () => {
  it.each([
    { report: result, headings: ['Group', 'Trips', 'Distance'] },
    {
      report: {
        ...result,
        reportType: 'VIOLATIONS' as const,
        rows: [
          {
            id: 'e1',
            name: 'Brake',
            timestamp: result.generatedAt,
            criterionName: 'Harsh brake',
            severity: 'HIGH',
          },
        ],
      },
      headings: ['Time', 'Violation', 'Severity'],
    },
    {
      report: {
        ...result,
        reportType: 'DRIVING_SCORE' as const,
        rows: [
          {
            id: 'v1',
            name: 'Truck 01',
            score: 78,
            criteria: { harsh_braking: { count: 2, amount: 10, cost: 4 } },
          },
        ],
      },
      headings: [
        'Group',
        'Score',
        'criteria harsh braking count',
        'criteria harsh braking amount',
        'criteria harsh braking cost',
      ],
    },
    {
      report: {
        ...result,
        reportType: 'EVENTS' as const,
        rows: [
          {
            id: 'e1',
            name: 'Truck 01',
            vehicleName: 'Truck 01',
            data: { sensorValues: { fuel_level: { value: 25, unit: '%' } } },
          },
        ],
      },
      headings: ['Vehicle', 'sensor fuel level'],
    },
    {
      report: {
        ...result,
        reportType: 'MAINTENANCE' as const,
        rows: [
          { id: 'v1', name: 'Truck 01', costTotal: 10, currency: 'EUR' },
          { id: 'TOTAL:EUR', name: 'Total', costTotal: 10, currency: 'EUR' },
        ],
      },
      headings: ['Group', 'Cost total', 'Currency'],
    },
  ])('derives translated columns from $report.reportType data', ({ report, headings }) => {
    render(<ResultTable runId={run.id} report={report} />, { wrapper: createWrapper() });
    for (const name of headings)
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Id' })).not.toBeInTheDocument();
    if (report.reportType === 'VIOLATIONS') expect(screen.getByText('High')).toBeInTheDocument();
    if (report.reportType === 'MAINTENANCE')
      expect(screen.getAllByText('10.00 EUR')).toHaveLength(2);
  });

  it('exports the columns displayed in saved order, excluding hidden columns', async () => {
    const downloads: URL[] = [];
    server.use(
      http.get('*/v1/reports/runs/:runId/export', ({ request }) => {
        downloads.push(new URL(request.url));
        return new HttpResponse('csv', { headers: { 'content-type': 'text/csv' } });
      })
    );
    preferences.columns = ['groupLabel', 'totalDistance'];
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = vi.fn(() => 'blob:test');
        static revokeObjectURL = vi.fn();
      }
    );
    render(<ResultTable runId={run.id} report={result} />, { wrapper: createWrapper() });
    await waitFor(() =>
      expect(screen.queryByRole('columnheader', { name: 'Trips' })).not.toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: 'CSV' }));
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].searchParams.get('columns')).toBe('groupLabel,totalDistance');
    expect(downloads[0].searchParams.get('format')).toBe('csv');
  });

  it('distinguishes expired and restricted results and replays expired run parameters', async () => {
    let body: unknown;
    server.use(
      http.get('*/v1/reports/runs/:runId', () =>
        HttpResponse.json({ ...run, result: null, resultExpired: true })
      ),
      http.post('*/v1/reports/templates/:id/runs', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { ...run, id: 'next-run', status: 'QUEUED', result: null },
          { status: 202 }
        );
      })
    );
    const onRun = vi.fn();
    const view = render(<RunViewer runId={run.id} onRun={onRun} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/This result has expired/)).toBeInTheDocument();
    expect(screen.getByText('Dispatcher')).toBeInTheDocument();
    expect(screen.queryByText('dispatcher-1')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CSV' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Re-run with same parameters' }));
    await waitFor(() => expect(onRun).toHaveBeenCalledWith('next-run'));
    expect(body).toEqual(run.parameters);
    view.unmount();
    server.use(
      http.get('*/v1/reports/runs/:runId', () =>
        HttpResponse.json({ ...run, result: null, resultRestricted: true })
      )
    );
    render(<RunViewer runId="restricted-run" onRun={onRun} />, { wrapper: createWrapper() });
    expect(
      await screen.findByText(/You do not have access to the vehicle scope/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/This result has expired/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CSV' })).not.toBeInTheDocument();
  });

  it('retains geofence counts, truncation and totals in the generic renderer', async () => {
    server.use(
      http.get('*/v1/reports/runs/:runId', () =>
        HttpResponse.json({
          ...run,
          parameters: { ...run.parameters, geofenceMode: 'outside' },
          result: { ...result, filteredCount: 7, totalCount: 40, limited: true },
        })
      )
    );
    render(<RunViewer runId={run.id} onRun={vi.fn()} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/7 of 40 matching events outside/)).toBeInTheDocument();
    expect(screen.getByText(/40 records matched/)).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
  });
});
