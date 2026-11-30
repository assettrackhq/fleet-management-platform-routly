// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MaintenancePlanView } from '@/lib/api';
import { createWrapper } from '@/test/utils';
import { RecordDraftPanel } from '../RecordDraftPanel';

const plan = {
  id: 'mp_oil_1',
  vehicleId: 'veh_1',
  name: 'Oil and filter change',
  odometerKm: 119_600,
  engineHours: 0,
} as MaintenancePlanView;

const preset = {
  vehicleId: plan.vehicleId,
  planId: plan.id,
  name: plan.name,
  odometerKm: plan.odometerKm,
  engineHours: plan.engineHours,
};

/**
 * Completing a plan opens the record form, prefilled from it, in the record
 * panel's frame — not a centred dialog. A re-render of the parent — the save
 * going pending, a focus refetch — must not reload the prefill over what was
 * typed.
 */
describe('RecordDraftPanel', () => {
  it('opens as a panel and keeps the typed form across re-renders', async () => {
    const props = { preset, plans: [plan], onClose: () => {}, onSubmit: async () => {} };
    const { rerender } = render(<RecordDraftPanel {...props} />, { wrapper: createWrapper() });

    expect(screen.getByRole('complementary', { name: plan.name })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const name = await screen.findByLabelText('Service');
    fireEvent.change(name, { target: { value: 'Oil, filter and air filter' } });
    rerender(<RecordDraftPanel isSaving {...props} />);
    rerender(<RecordDraftPanel {...props} />);

    expect(screen.getByLabelText('Service')).toHaveValue('Oil, filter and air filter');
  });
});
