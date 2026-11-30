import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TodayWidget } from '../TodayWidget';

const periodTotals = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useTrips', () => ({
  useTripsSummary: () => ({ data: { totalTrips: 0, totalDistance: 0 } }),
}));

vi.mock('@/components/vehicle/overview/periodTotals', () => ({
  usePeriodTotals: (...args: unknown[]) => {
    periodTotals(...args);
    return { totals: new Map(), isLoading: false };
  },
}));

describe('TodayWidget', () => {
  it('hands the interval totals the local day as instants, not bare dates', () => {
    render(<TodayWidget vehicleId="v1" range={{ from: '2026-10-14', to: '2026-10-14' }} />);

    const [, window] = periodTotals.mock.calls[0] as [string, { from: string; to: string }];
    expect(Date.parse(window.to) - Date.parse(window.from)).toBe(24 * 3600 * 1000 - 1);
    expect(new Date(window.from).getHours()).toBe(0);
  });

  it('shows no idle time for an asset without an engine', () => {
    const range = { from: '2026-10-14', to: '2026-10-14' };
    const { unmount } = render(<TodayWidget vehicleId="v1" range={range} />);
    expect(screen.getByText('Idling')).toBeInTheDocument();
    unmount();

    render(<TodayWidget vehicleId="v1" range={range} towed />);
    expect(screen.queryByText('Idling')).toBeNull();
  });
});
