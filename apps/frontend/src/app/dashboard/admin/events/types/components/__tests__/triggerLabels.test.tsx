import { render, screen } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import type { EventTypeFormData } from '../../types';
import { formDefaults } from '../formDefaults';
import { DigitalInputConfig } from '../triggers/DigitalInputConfig';
import { DurationConfig } from '../triggers/DurationConfig';
import { ExpressionConfig } from '../triggers/ExpressionConfig';
import { RangeConfig } from '../triggers/RangeConfig';
import { SensorLeapConfig } from '../triggers/SensorLeapConfig';
import { SensorValueConfig } from '../triggers/SensorValueConfig';
import { ThresholdConfig } from '../triggers/ThresholdConfig';

/**
 * Every trigger editor drew a visible `<Label>` above an input that it did not
 * point at: a click on the label focused nothing, and a screen reader announced
 * "edit text" with no name. Finding a field by its label is the binding itself.
 */
function Harness({ children }: { children: ReactNode }) {
  const methods = useForm<EventTypeFormData>({ defaultValues: formDefaults(undefined) });
  return <FormProvider {...methods}>{children}</FormProvider>;
}

const show = (Config: ComponentType) =>
  render(
    <Harness>
      <Config />
    </Harness>
  );

const CONTROL_ROLES = ['textbox', 'spinbutton', 'combobox', 'radiogroup'] as const;

describe('trigger editors name their fields', () => {
  it('threshold: each label reaches its control', () => {
    show(ThresholdConfig);

    expect(screen.getByLabelText(/Parameter/)).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText(/Operator/).tagName).toBe('SELECT');
    expect(screen.getByLabelText(/Value/)).toHaveAttribute('type', 'number');
    expect(screen.getByLabelText('Unit')).toHaveAttribute('type', 'text');
  });

  it('duration: the condition row is a named group', () => {
    show(DurationConfig);

    expect(screen.getByRole('group', { name: /Condition/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/Min\. duration/)).toHaveAttribute('type', 'number');
  });

  it.each([
    ['threshold', ThresholdConfig],
    ['range', RangeConfig],
    ['sensor value', SensorValueConfig],
    ['sensor leap', SensorLeapConfig],
    ['duration', DurationConfig],
    ['expression', ExpressionConfig],
    ['digital input', DigitalInputConfig],
  ])('%s: no control is left without a name', (_name, Config) => {
    show(Config);

    const controls = CONTROL_ROLES.flatMap((role) => screen.queryAllByRole(role));
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) expect(control).toHaveAccessibleName();
  });
});
