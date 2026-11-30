import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePageBoard } from '@/components/page-board';
import type { EcoSummaryBase } from '@/lib/api';
import { renderWithRouter } from '@/test/renderWithRouter';
import { BOARD_KEYS, useBoardBlocks } from './boardLayouts';
import { EfficiencyTab as BoardlessEfficiencyTab } from './EfficiencyTab';

// The board reads this person's saved arrangement, which needs a signed-in
// session; with none saved it lays the blocks out at their defaults.
vi.mock('@/hooks/useUserPreferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserPreferences')>()),
  useUserPreferences: () => ({ data: undefined }),
  useUpdateUserPreferences: () => ({ mutate: () => {}, isPending: false }),
}));

// The test is about the two rankings' headers, not their rows: two rows each,
// answered at once, instead of the demo fleet's full rankings over MSW. The
// fleet figures and the trend stay loading, so no chart chunk loads either.
const { summary, answered, loading } = vi.hoisted(() => {
  const summary: EcoSummaryBase = {
    tripCount: 3,
    avgEcoScore: 72,
    level: null,
    components: { fuel: 70, idling: 80, harsh: 65, speeding: 75, rpm: 70 },
    totals: {
      distanceKm: 120,
      durationSec: 7200,
      idleSec: 600,
      harshAccelCount: 1,
      harshBrakeCount: 2,
      harshCornerCount: 0,
      fuelConsumedLiters: null,
      fuelDistanceKm: null,
    },
  };
  const answered = <T,>(data: T) => ({ data, isLoading: false, isFetching: false });
  const loading = { data: undefined, isLoading: true, isFetching: true };
  return { summary, answered, loading };
});

vi.mock('@/hooks/useEcoDriving', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useEcoDriving')>()),
  useEcoDrivers: () =>
    answered({
      drivers: [
        { ...summary, driverId: 'd1', driverName: 'Anna Berg' },
        { ...summary, driverId: 'd2', driverName: 'Olof Lind' },
      ],
    }),
  useEcoVehicles: () =>
    answered({
      vehicles: [
        { ...summary, vehicleId: 'v1', vehicleName: 'Van 1', plateNumber: 'ABC123' },
        { ...summary, vehicleId: 'v2', vehicleName: 'Van 2', plateNumber: 'DEF456' },
      ],
    }),
  useEcoFleet: () => loading,
  useEcoTrips: () => loading,
}));

const day = (offset: number) =>
  new Date(Date.now() + offset * 24 * 3_600_000).toISOString().slice(0, 10);
const params = { from: day(-7), to: day(0), vehicleIds: [], driverIds: [] };

function EfficiencyTab() {
  const board = usePageBoard(BOARD_KEYS.efficiency, useBoardBlocks('efficiency'));
  return <BoardlessEfficiencyTab params={params} board={board} />;
}

/** Each ranking names its own subject above the names it lists. */
describe('EfficiencyTab', () => {
  it('heads the drivers ranking with Driver and the vehicles ranking with Vehicle', async () => {
    const { container } = renderWithRouter(<EfficiencyTab />);

    expect(await screen.findByText('Driver ranking')).toBeInTheDocument();
    expect(screen.getByText('Vehicle ranking')).toBeInTheDocument();
    // Header rows only: a role query over the whole board walks every cell.
    const [drivers, vehicles] = Array.from(container.querySelectorAll('thead'));
    expect(within(drivers).getByText('Driver')).toBeInTheDocument();
    expect(within(drivers).queryByText('Vehicle')).toBeNull();
    expect(within(vehicles).getByText('Vehicle')).toBeInTheDocument();
    expect(within(vehicles).queryByText('Driver')).toBeNull();
  });
});
