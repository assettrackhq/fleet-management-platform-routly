// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createVehiclePopup } from '../vehiclePopup';

/**
 * The popup's call to action has to be the thing you click.
 *
 * It was not: the anchor wrapped the name and the status line, while
 * "Open vehicle →" — the row that tells you what to do — sat outside it as a
 * plain div. Clicking the words that say "open" did nothing at all.
 */

const vehicle = {
  id: 'veh_1',
  name: 'Truck 021',
  plateNumber: 'T021TZA',
  status: 'moving',
  speed: 54,
  lat: -6.8,
  lng: 39.2,
};

describe('vehicle map popup', () => {
  it('makes the whole card, including the call to action, one link', () => {
    const popup = createVehiclePopup(vehicle);

    expect(popup.tagName).toBe('A');
    expect(popup.getAttribute('href')).toBe('/dashboard/vehicles/veh_1');
    expect(popup.textContent).toContain('Open vehicle');
    // Nothing outside the link: every row belongs to it.
    expect(popup.querySelector('a')).toBeNull();
  });

  it('navigates in-app rather than reloading, when a handler is given', () => {
    const onOpen = vi.fn();
    const popup = createVehiclePopup(vehicle, { onOpen });

    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    popup.dispatchEvent(event);

    expect(onOpen).toHaveBeenCalledWith('veh_1');
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves a ⌘-click to the browser, so a vehicle can open in a new tab', () => {
    const onOpen = vi.fn();
    const popup = createVehiclePopup(vehicle, { onOpen });

    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      metaKey: true,
    });
    popup.dispatchEvent(event);

    expect(onOpen).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('falls back to the href when no handler is given', () => {
    const popup = createVehiclePopup(vehicle);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    popup.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });

  it('dates the position when it is not current', () => {
    const hoursAgo = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
    const popup = createVehiclePopup({ ...vehicle, status: 'offline', lastSeen: hoursAgo });
    // The label and its value are a `dt`/`dd` pair rather than one sentence, so
    // this reads the row instead of the concatenated text of the whole card.
    const labels = [...popup.querySelectorAll('dt')].map((node) => node.textContent);
    const values = [...popup.querySelectorAll('dd')].map((node) => node.textContent);
    expect(labels).toContain('Last seen');
    expect(values).toContain('5 h ago');
  });

  it('says nothing about age for a position reported seconds ago', () => {
    const popup = createVehiclePopup({ ...vehicle, lastSeen: new Date().toISOString() });
    expect(popup.textContent).not.toContain('Last seen');
  });

  it('shows the place in words when there is an address, and in numbers otherwise', () => {
    expect(createVehiclePopup({ ...vehicle, location: 'Nyerere Road' }).textContent).toContain(
      'Nyerere Road'
    );
    expect(createVehiclePopup(vehicle).textContent).toContain('-6.8000, 39.2000');
  });
});

describe('createVehicleTooltip', () => {
  it('names the unit and nothing else', async () => {
    const { createVehicleTooltip } = await import('../vehiclePopup');
    const tip = createVehicleTooltip({ name: 'Truck 021', status: 'moving' });

    expect(tip.textContent).toContain('Truck 021');
    expect(tip.textContent).not.toContain('km/h');
    expect(tip.className).toContain('pointer-events-none');
  });
});
