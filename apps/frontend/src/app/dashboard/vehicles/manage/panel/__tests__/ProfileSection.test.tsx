import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProfileSection } from '../sections/ProfileSection';
import type { UnitRecord } from '../types';

const vehicle: UnitRecord = {
  customFields: {},
  id: 'v1',
  name: 'Truck',
  plateNumber: 'P217',
  isActive: true,
  assetClass: 'POWERED',
  ownershipStatus: 'OWNED',
  emissionStandard: 'Euro 6d',
  grossWeightKg: 40_000,
  lengthMm: 16_500,
  widthMm: 2550,
  heightMm: 4000,
  createdAt: '2026-10-20T00:00:00.000Z',
  updatedAt: '2026-10-20T00:00:00.000Z',
  deviceType: null,
  sensorCount: 0,
  lastPosition: null,
  todayStats: {
    distance: 0,
    maxSpeed: 0,
    avgSpeed: 0,
    points: 0,
    trips: 0,
    speedingCount: 0,
    harshCount: 0,
    idleMinutes: 0,
    fuelUsed: 0,
  },
};

describe('ProfileSection', () => {
  it('renders stored profile values and submits only changed profile fields', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(<ProfileSection vehicle={vehicle} save={save} />);
    expect(screen.getByLabelText('Ownership status')).toHaveValue('OWNED');
    expect(screen.getByLabelText('Emission standard')).toHaveValue('Euro 6d');
    expect(screen.getByLabelText('Gross weight (kg)')).toHaveValue(40_000);
    expect(screen.getByLabelText('Length (mm)')).toHaveValue(16_500);
    expect(screen.getByLabelText('Width (mm)')).toHaveValue(2550);
    expect(screen.getByLabelText('Height (mm)')).toHaveValue(4000);
    fireEvent.change(screen.getByLabelText('Ownership status'), {
      target: { value: 'FINANCE_LEASE' },
    });
    fireEvent.change(screen.getByLabelText('Emission standard'), { target: { value: 'Euro 6e' } });
    fireEvent.change(screen.getByLabelText('Gross weight (kg)'), { target: { value: '42000' } });
    fireEvent.change(screen.getByLabelText('Length (mm)'), { target: { value: '17000' } });
    fireEvent.change(screen.getByLabelText('Width (mm)'), { target: { value: '2600' } });
    fireEvent.change(screen.getByLabelText('Height (mm)'), { target: { value: '4100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        ownershipStatus: 'FINANCE_LEASE',
        emissionStandard: 'Euro 6e',
        grossWeightKg: 42_000,
        lengthMm: 17_000,
        widthMm: 2600,
        heightMm: 4100,
      })
    );
  });
});
