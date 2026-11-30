import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { customFieldsApi } from '@/lib/api/customFields';
import { CustomFieldsSettings } from './index';

vi.mock('@/hooks/useCustomFields', () => ({
  useCustomFields: () => ({
    data: [
      {
        id: 'cost',
        key: 'cost_centre',
        label: 'Cost centre',
        type: 'SELECT',
        required: true,
        options: ['North', 'South'],
        position: 0,
      },
    ],
  }),
  useRefreshCustomFields: () => vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/hooks/useRole', () => ({ useRole: () => ({ isAtLeast: () => true }) }));
vi.mock('@/lib/api/customFields', () => ({
  customFieldsApi: { create: vi.fn().mockResolvedValue({}) },
}));

describe('Vehicle field settings', () => {
  it('lists definitions and creates a SELECT field with separately edited options', async () => {
    render(<CustomFieldsSettings />);
    expect(screen.getByRole('cell', { name: 'Cost centre' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Create field' }));
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Depot' } });
    fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'depot' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'SELECT' } });
    fireEvent.change(screen.getByLabelText('Option 1'), { target: { value: 'Warsaw' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add option' }));
    fireEvent.change(screen.getByLabelText('Option 2'), { target: { value: 'Kraków' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(customFieldsApi.create).toHaveBeenCalledWith({
        entity: 'VEHICLE',
        key: 'depot',
        label: 'Depot',
        type: 'SELECT',
        options: ['Warsaw', 'Kraków'],
        required: false,
        position: 0,
      })
    );
  });
});
