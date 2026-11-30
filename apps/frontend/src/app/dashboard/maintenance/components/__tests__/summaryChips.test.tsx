// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getMaintenanceSummary } from '@/lib/api';
import { renderWithRouter } from '@/test/renderWithRouter';
import { SummaryTab } from '../SummaryTab';

describe('maintenance summary', () => {
  it('names the vehicle of every attention plan and recent record with a chip', async () => {
    const summary = await getMaintenanceSummary();
    expect(summary.attention.length).toBeGreaterThan(0);
    expect(summary.recent.length).toBeGreaterThan(0);

    renderWithRouter(
      <SummaryTab
        summary={summary}
        isLoading={false}
        isError={false}
        onRetry={() => {}}
        onSelect={() => {}}
        onComplete={() => {}}
        onOpenJournal={() => {}}
      />
    );

    const links = await screen.findAllByRole('link');
    const expected = [
      ...summary.attention.map((plan) => `/dashboard/vehicles/${plan.vehicleId}`),
      ...summary.recent
        .filter((record) => record.vehicle)
        .map((record) => `/dashboard/vehicles/${record.vehicleId}`),
    ];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(expected);
  });
});
