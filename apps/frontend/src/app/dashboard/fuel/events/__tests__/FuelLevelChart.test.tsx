import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const series = vi.fn();

// The chart is the unit under test; where the readings come from is not.
vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks')>()),
  useVehicleSeries: () => series(),
}));
// Loaded lazily by the component, and recharts draws nothing in jsdom.
vi.mock('@/components/charts/SeriesCharts', () => ({
  default: () => <div data-testid="level-series" />,
}));

import { FuelLevelChart } from '../FuelLevelChart';

const EVENT_AT = '2026-10-14T08:00:00.000Z';

/** A fuel-level series with `points` readings, or none for a silent sensor. */
function levelSeries(points: number) {
  return {
    data: {
      series: [
        {
          key: 'fuelLevel',
          source: 'channel',
          unit: 'L',
          points: Array.from({ length: points }, (_, index) => ({
            timestamp: new Date(Date.parse(EVENT_AT) + index * 60_000).toISOString(),
            avg: 40 + index,
            min: 40 + index,
            max: 40 + index,
          })),
        },
      ],
    },
    isLoading: false,
  };
}

describe('FuelLevelChart', () => {
  beforeEach(() => series.mockReset());

  it('prints the recorded tank levels and draws the series', async () => {
    series.mockReturnValue(levelSeries(3));

    render(
      <FuelLevelChart vehicleId="v1" timestamp={EVENT_AT} levelBefore={42.5} levelAfter={78} />
    );

    expect(screen.getByText('42.5 L → 78 L')).toBeInTheDocument();
    expect(await screen.findByTestId('level-series')).toBeInTheDocument();
  });

  it('shows the empty state instead of a blank chart when the sensor is silent', () => {
    series.mockReturnValue(levelSeries(0));

    render(
      <FuelLevelChart vehicleId="v1" timestamp={EVENT_AT} levelBefore={42.5} levelAfter={78} />
    );

    expect(screen.getByText('No tank level readings around this event')).toBeInTheDocument();
    expect(screen.queryByTestId('level-series')).not.toBeInTheDocument();
  });
});
