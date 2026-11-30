// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { getStatusColor } from '@/lib/vehicleStatusColors';
import type { MapVehicleRow } from '../../types';
import { createMarkerElement } from '../createMarker';

const base: MapVehicleRow = {
  id: 'v1',
  name: 'Truck 021',
  status: 'moving',
  speed: 54,
  lat: -6.8,
  lng: 39.2,
  heading: 90,
};

// The badge holds two glyphs: an arrow for a vehicle under way, and a dot for
// one that is not. Whichever is inapplicable is hidden.
const arrowOf = (root: HTMLElement) => root.querySelectorAll('svg')[0] as SVGSVGElement;
const dotOf = (root: HTMLElement) => root.querySelectorAll('svg')[1] as SVGSVGElement;
const visible = (el: SVGSVGElement) => el.style.display !== 'none';

describe('vehicle map marker', () => {
  it('points the arrow along the reported course', () => {
    const { root } = createMarkerElement(base);
    expect(arrowOf(root).style.transform).toBe('rotate(90deg)');
  });

  it('redraws when the vehicle changes, instead of freezing on first render', () => {
    // The marker used to be created once and only ever repositioned, so a
    // vehicle that pulled over stayed drawn as moving until a page reload.
    const { root, update } = createMarkerElement(base);
    expect(arrowOf(root).style.color).toBe('rgb(34, 197, 94)'); // moving → green

    update({ ...base, status: 'offline', speed: 0 });
    expect(arrowOf(root).style.color).toBe('rgb(239, 68, 68)'); // offline → red
  });

  it('does not claim a direction for a vehicle that is not moving', () => {
    // Its last course is stale, and an arrow pointing north would be a
    // confident lie. The fleet map draws a plain dot here, and so does this.
    const { root } = createMarkerElement({ ...base, status: 'stopped', heading: 270 });
    expect(visible(arrowOf(root))).toBe(false);
    expect(visible(dotOf(root))).toBe(true);
  });

  it('shows the arrow again once the vehicle is under way', () => {
    const { root, update } = createMarkerElement({ ...base, status: 'stopped' });
    update({ ...base, status: 'moving', heading: 270 });
    expect(visible(arrowOf(root))).toBe(true);
    expect(arrowOf(root).style.transform).toBe('rotate(270deg)');
  });

  it('falls back to a dot when a moving vehicle reports no course', () => {
    const { root } = createMarkerElement({ ...base, status: 'moving', heading: null });
    expect(visible(arrowOf(root))).toBe(false);
  });

  it('shows the vehicle name and keeps it current', () => {
    const { root, update } = createMarkerElement(base);
    expect(root.textContent).toContain('Truck 021');
    update({ ...base, name: 'Truck 022' });
    expect(root.textContent).toContain('Truck 022');
  });

  it('uses one palette with the rest of the UI — a parked vehicle is not an alarm', () => {
    expect(getStatusColor('stopped')).not.toBe(getStatusColor('offline'));
    expect(getStatusColor('anything-unknown')).toBe(getStatusColor('offline'));
  });
});
