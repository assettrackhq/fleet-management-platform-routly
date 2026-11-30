import { RoutlyApiError } from '@routly/sdk';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdditionalFieldsSection } from '../sections/customFields';
import type { UnitRecord } from '../types';

vi.mock('@/hooks/useCustomFields', () => ({
  useCustomFields: () => ({
    data: [
      {
        key: 'cost',
        label: 'Cost centre',
        type: 'SELECT',
        required: true,
        options: ['North', 'South'],
      },
      { key: 'lease', label: 'Leasing contract', type: 'TEXT', required: false },
      { key: 'weight', label: 'Custom weight', type: 'NUMBER', required: false },
      { key: 'due', label: 'Calibration due', type: 'DATE', required: false },
    ],
  }),
}));
vi.mock('@/hooks', () => ({ useRole: () => ({ isAtLeast: () => true }) }));
const vehicle: UnitRecord = {
  id: 'v1',
  name: 'Truck',
  plateNumber: 'CF217',
  isActive: true,
  createdAt: '2026-10-20T00:00:00.000Z',
  updatedAt: '2026-10-20T00:00:00.000Z',
  customFields: { cost: 'North' },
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
describe('Additional fields section', () => {
  it('renders every control, submits typed values, and displays a server refusal on its field', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(
        new RoutlyApiError(
          {
            detail: 'Invalid fields',
            ...{ errors: [{ field: 'customFields.lease', message: 'Contract already closed' }] },
          },
          400
        )
      )
      .mockResolvedValue(undefined);
    render(<AdditionalFieldsSection vehicle={vehicle} save={save} />);
    expect(screen.getByLabelText(/Cost centre/)).toHaveValue('North');
    expect(screen.getByLabelText('Custom weight')).toHaveAttribute('type', 'number');
    expect(screen.getByLabelText('Calibration due')).toHaveAttribute('type', 'date');
    fireEvent.change(screen.getByLabelText('Leasing contract'), { target: { value: 'LEASE-217' } });
    fireEvent.change(screen.getByLabelText('Custom weight'), { target: { value: '12.5' } });
    fireEvent.change(screen.getByLabelText('Calibration due'), { target: { value: '2027-04-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('alert')).toHaveTextContent('Contract already closed');
    expect(save).toHaveBeenCalledWith({
      customFields: { cost: 'North', lease: 'LEASE-217', weight: 12.5, due: '2027-04-15' },
    });
    fireEvent.change(screen.getByLabelText('Leasing contract'), { target: { value: 'LEASE-218' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });
});
