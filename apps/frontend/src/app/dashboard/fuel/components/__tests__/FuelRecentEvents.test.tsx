import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FuelEventRow } from '@/lib/api';
import { renderWithRouter } from '@/test/renderWithRouter';
import { FuelRecentEvents } from '../FuelRecentEvents';

const drain: FuelEventRow = {
  id: 'e1',
  type: 'FUEL_DRAIN',
  timestamp: new Date().toISOString(),
  vehicleId: 'v7',
  vehicleName: 'Truck 007',
  volume: -42,
  data: { drainType: 'sudden' },
};

describe('FuelRecentEvents', () => {
  it('names the vehicle with a chip that opens it', async () => {
    renderWithRouter(<FuelRecentEvents events={[drain]} />);

    const chip = await screen.findByRole('link', { name: 'Truck 007' });
    expect(chip).toHaveAttribute('href', '/dashboard/vehicles/v7');
  });
});
