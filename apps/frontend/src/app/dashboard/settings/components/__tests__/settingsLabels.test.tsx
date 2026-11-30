import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InputField } from '../BrandingFields';
import { FuelSettings } from '../FuelSettings';
import { StatusSettings } from '../StatusSettings';

vi.mock('@/hooks/useRole', () => ({ useRole: () => ({ isAdmin: true }) }));
vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks')>()),
  useFuelSettings: () => ({
    data: { pricePerLiter: 1.5, currency: 'EUR', defaultPricePerLiter: 1, defaultCurrency: 'USD' },
    isLoading: false,
  }),
  useUpdateFuelSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useStatusSettings: () => ({
    data: { offlineThresholdMinutes: 30, defaultOfflineThresholdMinutes: 15 },
    isLoading: false,
  }),
  useUpdateStatusSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

/** A settings field is found by the words printed above it, or it has no name. */
describe('settings fields are bound to their labels', () => {
  it('fuel: price and currency', () => {
    render(<FuelSettings />);

    expect(screen.getByLabelText('Price per litre')).toHaveAttribute('type', 'number');
    expect(screen.getByLabelText('Currency')).toHaveAttribute('type', 'text');
  });

  it('status: the offline threshold', () => {
    render(<StatusSettings />);

    expect(screen.getByLabelText('Offline threshold (minutes)')).toHaveAttribute('type', 'number');
  });

  it('branding: two fields on one screen do not share an id', () => {
    render(
      <>
        <InputField label="Company" value="Routly" onChange={vi.fn()} />
        <InputField label="Support email" value="help@example.test" onChange={vi.fn()} />
      </>
    );

    expect(screen.getByLabelText('Company')).toHaveValue('Routly');
    expect(screen.getByLabelText('Support email')).toHaveValue('help@example.test');
  });
});
