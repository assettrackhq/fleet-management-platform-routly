import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';
import { severityDotClass, severityPaint } from './severityTone';
import { ViolationsSideList } from './ViolationsSideList';

const rows = [
  {
    id: 'v1',
    dateTime: '2026-10-05T10:00:00.000Z',
    vehicle: { id: 'veh1', name: 'Truck 1' },
    driver: null,
    criterion: { slug: 'speeding', name: 'Speeding' },
    value: 25,
    severity: 'HIGH',
    tier: 1,
    weight: 3,
    cost: 1.5,
    durationSec: 60,
    distanceKm: 2.5,
    endTime: null,
    place: null,
    to: { lat: 52.5, lon: 13.4 },
  },
  {
    id: 'v2',
    dateTime: '2026-10-05T09:00:00.000Z',
    vehicle: { id: 'veh1', name: 'Truck 1' },
    driver: null,
    criterion: { slug: 'harsh-braking', name: 'Harsh braking' },
    value: 0.6,
    severity: 'MEDIUM',
    tier: 1,
    weight: 6,
    cost: 0.6,
    durationSec: 0,
    distanceKm: 0,
    endTime: null,
    place: null,
    to: null,
  },
] as Parameters<typeof ViolationsSideList>[0]['rows'];

describe('severity tones', () => {
  it('gives each severity its own token and unknown ones the neutral', () => {
    const dots = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map(severityDotClass);
    expect(new Set(dots).size).toBe(4);
    expect(severityDotClass('???')).toBe('bg-info');
  });

  it('paints the map with a colour per severity even without a canvas', () => {
    const paint = severityPaint();
    expect(paint('MEDIUM')).not.toBe(paint('HIGH'));
    expect(paint('???')).toBe(paint(''));
  });
});

describe('ViolationsSideList', () => {
  it('counts coordinate-less violations and selects rows', async () => {
    const onSelect = vi.fn();
    renderWithRouter(
      <ViolationsSideList
        rows={rows}
        selectedId={null}
        onSelect={onSelect}
        isLoading={false}
        error={null}
        showNoCoordsNote={false}
      />
    );
    expect(await screen.findByText('No coordinates: 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Speeding/ }));
    expect(onSelect).toHaveBeenCalledWith('v1');
  });

  it('puts the vehicle chip beside the select button, never inside it', async () => {
    const onSelect = vi.fn();
    const { container } = renderWithRouter(
      <ViolationsSideList
        rows={rows}
        selectedId={null}
        onSelect={onSelect}
        isLoading={false}
        error={null}
        showNoCoordsNote={false}
      />
    );

    const chips = await screen.findAllByRole('link', { name: 'Truck 1' });
    expect(chips).toHaveLength(2);
    expect(chips[0]).toHaveAttribute('href', '/dashboard/vehicles/veh1');
    const interactive = 'a, button, input, select, textarea, [tabindex], [role="button"]';
    for (const control of container.querySelectorAll('button, a')) {
      expect(control.querySelector(interactive)).toBeNull();
    }
    // Opening the vehicle does not select the row as well.
    fireEvent.click(chips[0] as HTMLElement);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
