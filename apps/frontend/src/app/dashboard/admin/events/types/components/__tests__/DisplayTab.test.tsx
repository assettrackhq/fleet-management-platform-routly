import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import type { EventTypeFormData } from '../../types';
import { DisplayTab } from '../DisplayTab';

const resetEventTypeDisplay = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  resetEventTypeDisplay,
}));

function Harness({ children }: { children: ReactNode }) {
  const methods = useForm<EventTypeFormData>({
    defaultValues: {
      stateMode: 'STATEFUL',
      display: {
        showOnMap: true,
        showInUnitList: true,
        color: 'event-green',
        icon: 'navigation',
        priority: 10,
        holdMinutes: 0,
      },
    } as EventTypeFormData,
  });
  // What the React Compiler makes of EventTypeForm: `useForm` hands back the
  // same object every render, so the provider element is kept and the tab
  // under it is never re-rendered from above.
  return useMemo(() => <FormProvider {...methods}>{children}</FormProvider>, [methods, children]);
}

describe('DisplayTab', () => {
  it('offers the state mode and previews the marker and badge', () => {
    render(
      <Harness>
        <DisplayTab />
      </Harness>
    );

    expect(screen.getByText('State mode')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  // Under the compiler only a subscription in the tab itself can redraw it.
  it('redraws the marker and badge when the color changes', () => {
    render(
      <Harness>
        <DisplayTab />
      </Harness>
    );
    const badge = screen.getByText('Active');
    const swatch = badge.previousElementSibling as HTMLElement;
    const select = screen.getByDisplayValue('event-green');

    fireEvent.change(select, { target: { value: 'event-yellow' } });
    expect(badge).toHaveClass('bg-event-yellow/12', 'text-event-yellow');
    expect(swatch).toHaveClass('text-event-yellow');

    fireEvent.change(select, { target: { value: 'event-indigo' } });
    expect(badge).toHaveClass('bg-event-indigo/12', 'text-event-indigo');
    expect(swatch).toHaveClass('text-event-indigo');
    expect(swatch).not.toHaveClass('text-event-yellow');
  });

  it('locks the trigger note for system states', () => {
    render(
      <Harness>
        <DisplayTab isSystem />
      </Harness>
    );

    expect(
      screen.getByText('System states are always stateful; the trigger is locked.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Stateful — stays on while the condition holds')).toBeNull();
  });

  it('resets an overridden system state to the default display', async () => {
    resetEventTypeDisplay.mockResolvedValue({
      id: 'sys-moving',
      isSystem: true,
      displayOverridden: false,
      displayConfig: { color: 'event-blue', icon: 'navigation', priority: 10 },
    });
    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <Harness>
          <DisplayTab isSystem eventTypeId="sys-moving" overridden />
        </Harness>
      </Wrapper>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));

    await waitFor(() => expect(resetEventTypeDisplay).toHaveBeenCalledWith('sys-moving'));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Reset to default' })).toBeNull()
    );
  });

  it('offers no reset when the organization has no override', () => {
    render(
      <Harness>
        <DisplayTab isSystem eventTypeId="sys-moving" />
      </Harness>
    );
    expect(screen.queryByRole('button', { name: 'Reset to default' })).toBeNull();
  });
});
