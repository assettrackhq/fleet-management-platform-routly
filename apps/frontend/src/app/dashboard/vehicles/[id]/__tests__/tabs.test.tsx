import { useLocation } from '@tanstack/react-router';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { presetRange } from '@/components/vehicle/period';
import { resolveTab, VEHICLE_TABS, visibleTabs } from '@/components/vehicle/tabs';
import { Route } from '@/routes/_authenticated/dashboard/vehicles/$id';
import { renderWithRouter } from '@/test/renderWithRouter';
import { useVehiclePage } from '../state/useVehiclePage';

describe('visibleTabs', () => {
  it('gives a powered vehicle every tab', () => {
    expect(visibleTabs({ towed: false, hasFuelSensor: false })).toEqual([...VEHICLE_TABS]);
  });

  it('drops fuel and driving from a trailer without a fuel sensor', () => {
    const tabs = visibleTabs({ towed: true, hasFuelSensor: false });
    expect(tabs).not.toContain('fuel');
    expect(tabs).not.toContain('driving');
    expect(visibleTabs({ towed: true, hasFuelSensor: true })).toContain('fuel');
  });
});

describe('resolveTab', () => {
  it('falls back to the overview for a tab this vehicle lacks or none at all', () => {
    const trailer = visibleTabs({ towed: true, hasFuelSensor: false });
    expect(resolveTab('fuel', trailer)).toBe('overview');
    expect(resolveTab(undefined, trailer)).toBe('overview');
    expect(resolveTab('device', trailer)).toBe('device');
  });
});

describe('the route search', () => {
  const validate = Route.options.validateSearch as (raw: Record<string, unknown>) => unknown;

  it('keeps a known tab and a day, and drops what it does not know', () => {
    expect(validate({ tab: 'fuel', from: '2026-10-01', to: '2026-10-03' })).toEqual({
      tab: 'fuel',
      from: '2026-10-01',
      to: '2026-10-03',
    });
    // A tab the page does not have opens the overview.
    expect(validate({ tab: 'replay', from: 'yesterday' })).toEqual({});
    // The panel's History and Notes survive its expand control.
    expect(validate({ tab: 'timeline' })).toEqual({ tab: 'timeline' });
    expect(validate({ tab: 'notes' })).toEqual({ tab: 'notes' });
  });
});

function Probe() {
  const page = useVehiclePage();
  const { search } = useLocation();
  return (
    <div>
      <output aria-label="state">{`${page.tab} ${page.range.from} ${page.range.to}`}</output>
      <output aria-label="url">{JSON.stringify(search)}</output>
      <button type="button" onClick={() => page.setTab('device')}>
        device
      </button>
      <button type="button" onClick={() => page.setTab('overview')}>
        overview
      </button>
    </div>
  );
}

describe('useVehiclePage', () => {
  it('reads the tab and period from the URL', async () => {
    renderWithRouter(<Probe />, '/?tab=trips&from=2026-10-01&to=2026-10-03');
    expect(await screen.findByLabelText('state')).toHaveTextContent('trips 2026-10-01 2026-10-03');
  });

  it('defaults to the overview for today and keeps defaults out of the URL', async () => {
    const today = presetRange('today');
    renderWithRouter(<Probe />);
    expect(await screen.findByLabelText('state')).toHaveTextContent(
      `overview ${today.from} ${today.to}`
    );
    fireEvent.click(screen.getByRole('button', { name: 'device' }));
    expect(await screen.findByLabelText('url')).toHaveTextContent('{"tab":"device"}');
    fireEvent.click(screen.getByRole('button', { name: 'overview' }));
    expect(await screen.findByLabelText('url')).toHaveTextContent('{}');
  });
});
