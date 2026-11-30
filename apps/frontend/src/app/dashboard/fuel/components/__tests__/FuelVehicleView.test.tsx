import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { FuelVehicleView } from '../FuelVehicleView';

const answered = () => ({
  data: { rows: [], data: [] } as { rows: unknown[]; data: unknown[] } | undefined,
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
});
const queries = vi.hoisted(() => ({}) as Record<string, ReturnType<typeof answered>>);

vi.mock('@/hooks', () => ({
  useFuelTimeseries: () => queries.timeseries,
  useFuelEvents: () => queries.events,
  useFuelQuality: () => queries.quality,
}));
vi.mock('../FuelKpiCards', () => ({ FuelKpiCards: () => <p>figures</p> }));
vi.mock('../FuelVehicleCharts', () => ({ FuelVehicleCharts: () => null }));
vi.mock('../../events/components/FuelEventsTable', () => ({
  FuelEventsTable: () => <p>events</p>,
}));

const view = (
  <FuelVehicleView
    vehicleId="v1"
    range={{ from: '2026-01-01', to: '2026-01-07' }}
    bucket="day"
    onBucketChange={vi.fn()}
  />
);

describe('FuelVehicleView', () => {
  beforeEach(() => {
    queries.timeseries = answered();
    queries.events = answered();
    queries.quality = answered();
  });

  it('shows a failed request as a failure with a retry, not as zero fuel', () => {
    queries.events = { ...answered(), data: undefined, isError: true };
    render(view);

    expect(screen.getByText(i18n.t('common.error'))).toBeInTheDocument();
    expect(screen.queryByText('figures')).not.toBeInTheDocument();
    expect(screen.queryByText('events')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('fleet.tryAgain') }));
    expect(queries.events.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the figures and events once every request answered', () => {
    render(view);

    expect(screen.getByText('figures')).toBeInTheDocument();
    expect(screen.getByText('events')).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('common.error'))).not.toBeInTheDocument();
  });
});
