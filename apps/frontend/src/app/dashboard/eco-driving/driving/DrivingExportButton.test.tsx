import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { endOfLocalDay, startOfLocalDay } from '@/lib/dates';
import { createWrapper } from '@/test/utils';
import { DrivingExportButton } from './DrivingExportButton';

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'Enter' });

describe('DrivingExportButton', () => {
  it('offers csv, xlsx and pdf in the export menu', async () => {
    render(
      <DrivingExportButton
        reportType="DRIVING_SCORE"
        rowGroupBy="DRIVER"
        from="2026-09-29"
        to="2026-10-06"
        vehicleIds={[]}
        driverIds={[]}
        criteria={[]}
      />,
      { wrapper: createWrapper() }
    );
    openMenu();
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['CSV.csv', 'Excel.xlsx', 'PDF.pdf']);
  });

  it('exports whole local days and the criteria on screen', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('*/v1/reports/export', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return new HttpResponse('x', { headers: { 'Content-Type': 'text/csv' } });
      })
    );
    render(
      <DrivingExportButton
        reportType="VIOLATIONS"
        rowGroupBy="VEHICLE"
        from="2026-09-29"
        to="2026-10-06"
        vehicleIds={['veh-1']}
        driverIds={[]}
        criteria={['speeding']}
      />,
      { wrapper: createWrapper() }
    );
    openMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /CSV/ }));
    await waitFor(() => expect(body).not.toBeNull());
    expect(body).toMatchObject({
      reportType: 'VIOLATIONS',
      rowGroupBy: 'VEHICLE',
      from: startOfLocalDay('2026-09-29'),
      to: endOfLocalDay('2026-10-06'),
      vehicleIds: ['veh-1'],
      eventTypes: ['speeding'],
    });
  });

  it('sends the violations tab’s severity and minimum value, as the feed reads them', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('*/v1/reports/export', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return new HttpResponse('x', { headers: { 'Content-Type': 'text/csv' } });
      })
    );
    render(
      <DrivingExportButton
        reportType="VIOLATIONS"
        rowGroupBy="DRIVER"
        from="2026-09-29"
        to="2026-10-06"
        vehicleIds={[]}
        driverIds={['unassigned']}
        criteria={['harsh-braking']}
        severity={['high', 'nonsense']}
        minValue={0.4}
      />,
      { wrapper: createWrapper() }
    );
    openMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /CSV/ }));
    await waitFor(() => expect(body).not.toBeNull());
    expect(body).toMatchObject({
      driverIds: ['unassigned'],
      eventTypes: ['harsh-braking'],
      severities: ['HIGH'],
      minValue: 0.4,
    });
  });

  it('leaves the violations filters out of a Driving Score file', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('*/v1/reports/export', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return new HttpResponse('x', { headers: { 'Content-Type': 'text/csv' } });
      })
    );
    render(
      <DrivingExportButton
        reportType="DRIVING_SCORE"
        rowGroupBy="DRIVER"
        from="2026-09-29"
        to="2026-10-06"
        vehicleIds={[]}
        driverIds={[]}
        criteria={[]}
        severity={['HIGH']}
        minValue={1}
      />,
      { wrapper: createWrapper() }
    );
    openMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /CSV/ }));
    await waitFor(() => expect(body).not.toBeNull());
    expect(body).not.toHaveProperty('severities');
    expect(body).not.toHaveProperty('minValue');
  });
});
