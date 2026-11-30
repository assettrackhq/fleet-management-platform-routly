import { fireEvent, render, screen, within } from '@testing-library/react';
import { type ReactNode, useMemo } from 'react';
import { FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import type { EventTypeFormData } from '../../types';
import { formDefaults } from '../formDefaults';
import { OutputSensors } from '../OutputSensors';

const getSensorTypesInUse = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getSensorTypesInUse,
}));

vi.mock('@/hooks/useRole', () => ({ useRole: () => ({ isAdmin: true }) }));

/** What the form would save, beside the tab. */
function Chosen() {
  const { control } = useFormContext<EventTypeFormData>();
  const sensors = useWatch({ control, name: 'outputConfig.sensors' });
  return <output aria-label="chosen">{(sensors ?? []).join(',')}</output>;
}

function Harness({
  sensors,
  children,
}: {
  sensors: EventTypeFormData['outputConfig']['sensors'];
  children: ReactNode;
}) {
  const defaults = formDefaults(undefined);
  const methods = useForm<EventTypeFormData>({
    defaultValues: { ...defaults, outputConfig: { ...defaults.outputConfig, sensors } },
  });
  return useMemo(() => <FormProvider {...methods}>{children}</FormProvider>, [methods, children]);
}

function renderTab(sensors: EventTypeFormData['outputConfig']['sensors'] = []) {
  render(
    <Harness sensors={sensors}>
      <OutputSensors />
      <Chosen />
    </Harness>,
    { wrapper: createWrapper() }
  );
}

const sensors = () => within(screen.getByRole('group', { name: 'Sensor values at the event' }));

describe('OutputSensors', () => {
  it('offers the sensor types the units carry and picks them for the output', async () => {
    getSensorTypesInUse.mockResolvedValue([
      { type: 'fuel_level', units: 3 },
      { type: 'door', units: 1 },
    ]);
    renderTab();

    const fuel = await sensors().findByRole('button', { name: /Fuel level/ });
    expect(fuel).toHaveAttribute('aria-pressed', 'false');
    expect(fuel).toHaveTextContent('3 units');
    expect(sensors().queryByRole('button', { name: /Temperature/ })).not.toBeInTheDocument();

    fireEvent.click(fuel);
    fireEvent.click(sensors().getByRole('button', { name: /Door/ }));
    expect(screen.getByLabelText('chosen')).toHaveTextContent('fuel_level,door');
    expect(fuel).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(fuel);
    expect(screen.getByLabelText('chosen')).toHaveTextContent(/^door$/);
  });

  it('keeps a chosen type no unit carries any more, so it can be taken off', async () => {
    getSensorTypesInUse.mockResolvedValue([{ type: 'door', units: 1 }]);
    renderTab(['temperature']);

    const cold = await sensors().findByRole('button', { name: /Temperature/ });
    expect(cold).toHaveAttribute('aria-pressed', 'true');
    expect(cold).toHaveTextContent('no unit has it');
    fireEvent.click(cold);
    expect(screen.getByLabelText('chosen')).toBeEmptyDOMElement();
  });

  it('says so when no unit has a sensor yet', async () => {
    getSensorTypesInUse.mockResolvedValue([]);
    renderTab();
    expect(await screen.findByText(/No unit has sensors yet/)).toBeInTheDocument();
  });
});
