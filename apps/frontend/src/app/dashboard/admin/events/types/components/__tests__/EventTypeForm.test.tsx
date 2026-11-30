import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EventTypeWithCategory } from '@/lib/api';
import { createWrapper } from '@/test/utils';
import type { EditScope } from '../../payload';
import { EventTypeForm } from '../EventTypeForm';

const systemType = {
  id: 'ety-1',
  domain: 'ECO_DRIVING',
  name: 'Speeding',
  slug: 'speeding',
  description: null,
  triggerType: 'THRESHOLD',
  triggerConfig: { field: 'speed', operator: 'gt', value: 90, unit: 'km/h' },
  severity: 'HIGH',
  isSystem: true,
  isActive: true,
  stateMode: null,
  displayConfig: null,
} as unknown as EventTypeWithCategory;

function renderForm(scope: EditScope, eventType: EventTypeWithCategory = systemType) {
  render(
    <EventTypeForm eventType={eventType} scope={scope} onSubmit={vi.fn()} onCancel={vi.fn()} />,
    { wrapper: createWrapper() }
  );
}

const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

describe('EventTypeForm for a manager', () => {
  it('shows the type read-only and offers nothing to save', () => {
    renderForm('view');

    expect(screen.getByText(/only an admin can change it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Speeding')).toBeDisabled();
  });
});

describe('EventTypeForm on a system type', () => {
  it('opens an org admin on Display and shows the rest read-only, saying why', () => {
    renderForm('display');

    expect(screen.getByRole('tab', { name: 'Display' })).toHaveAttribute('aria-selected', 'true');

    tab('General');
    expect(screen.getByText(/You can change only its display/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Speeding')).toBeDisabled();
    expect(screen.getByLabelText('Active')).toBeDisabled();

    tab('Trigger');
    expect(screen.getByText(/You can change only its display/)).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { pressed: false })) {
      expect(button).toBeDisabled();
    }
  });

  it('lets a SUPER_ADMIN edit the general fields, with the slug and trigger locked', () => {
    renderForm('system');

    expect(screen.queryByText(/You can change only its display/)).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Speeding')).toBeEnabled();
    expect(screen.getByDisplayValue('speeding')).toBeDisabled();

    tab('Trigger');
    expect(
      screen.getByText('The trigger and slug of a system type are fixed.')
    ).toBeInTheDocument();
  });
});

describe('EventTypeForm on the geofence calculator types', () => {
  it('offers no zone to pick, and says the geofences decide', () => {
    const geofenceEnter = {
      ...systemType,
      name: 'Geofence entry',
      slug: 'geofence_enter',
      triggerType: 'GEOFENCE',
      triggerConfig: {},
    } as unknown as EventTypeWithCategory;
    renderForm('system', geofenceEnter);

    tab('Trigger');
    expect(screen.getByText(/Recorded for every geofence/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Geofence')).not.toBeInTheDocument();
  });
});

describe('EventTypeForm on the harsh and fuel calculator types', () => {
  it('shows the harsh threshold the detector reads, and says the trigger does not fire alone', () => {
    const harshBraking = {
      ...systemType,
      name: 'Harsh braking',
      slug: 'harsh_braking',
      triggerConfig: { field: 'deceleration', operator: 'gt', value: 3, unit: 'm/s²' },
    } as unknown as EventTypeWithCategory;
    renderForm('system', harshBraking);

    tab('Trigger');
    expect(screen.getByText(/not by this trigger on its own/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('3')).toBeDisabled();
  });

  it('offers no sensor leap for fills and drains, and says the fuel module decides', () => {
    const fuelFill = {
      ...systemType,
      name: 'Refuel',
      slug: 'fuel_fill',
      triggerType: 'SENSOR_LEAP',
      triggerConfig: { sensor: 'fuel_level', direction: 'increase', minChange: 10 },
    } as unknown as EventTypeWithCategory;
    renderForm('system', fuelFill);

    tab('Trigger');
    expect(screen.getByText(/detected by the fuel module/)).toBeInTheDocument();
    expect(screen.queryByDisplayValue('10')).not.toBeInTheDocument();
  });
});
