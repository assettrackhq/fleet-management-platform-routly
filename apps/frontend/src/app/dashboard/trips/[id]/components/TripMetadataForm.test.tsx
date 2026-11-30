import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TripDetailResponse } from '@/lib/api';
import { createWrapper } from '@/test/utils';
import { TripMetadataForm } from './TripMetadataForm';

const profile = vi.hoisted(() => ({ role: 'USER' }));
vi.mock('@/hooks/useUserPreferences', () => ({
  useUserProfile: () => ({ data: profile, isLoading: false }),
}));

const trip: TripDetailResponse = {
  id: 'trip-override',
  vehicleId: 'vehicle-1',
  vehicle: { id: 'vehicle-1', name: 'Truck', plateNumber: 'TEST' },
  driverId: 'driver-1',
  driver: { id: 'driver-1', name: 'Anna' },
  startTime: '2026-10-01T10:00:00Z',
  endTime: '2026-10-01T11:00:00Z',
  distance: 20,
  duration: 3600,
  maxSpeed: 80,
  avgSpeed: 20,
  tripType: 'BUSINESS',
  tags: [],
  createdAt: '2026-10-01T11:00:00Z',
  expenseCount: 0,
  expenses: [],
  track: [],
  totalExpenses: 0,
};

describe('TripMetadataForm driver permissions', () => {
  it.each(['USER', 'MANAGER'])(
    'restricts the driver control for %s while keeping metadata editable',
    (role) => {
      profile.role = role;
      render(<TripMetadataForm trip={trip} onSave={vi.fn()} isLoading={false} />, {
        wrapper: createWrapper(),
      });

      // The driver is the Radix combobox; trip type remains a native select.
      const [driver, tripType] = screen.getAllByRole('combobox');
      if (role === 'USER') {
        expect(driver).toBeDisabled();
        expect(
          screen.queryByRole('button', { name: 'Clear driver selection' })
        ).not.toBeInTheDocument();
      } else {
        expect(driver).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Clear driver selection' })).toBeEnabled();
      }
      expect(tripType).toBeEnabled();
    }
  );
});
