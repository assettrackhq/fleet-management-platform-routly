// @vitest-environment jsdom
import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import { APP_CAMERA_MOVE } from '@/components/map/cameraMoves';
import { registerFleetMapInteractions } from '../mapInteractions';

/**
 * The fleet map stops framing the fleet once the viewer takes the camera — and
 * it used to decide that from `zoomstart` alone. Its own opening fit raises
 * that event, so auto-fit was off before anyone had touched the map: it framed
 * the fleet once, never again, and offered "Fit to fleet" from the first
 * second.
 */

type Listener = (event: unknown) => void;

function fakeMap() {
  const listeners = new Map<string, Listener[]>();
  const map = {
    on: vi.fn((type: string, a: unknown, b?: unknown) => {
      // Layer-scoped handlers pass the layer id second; map-wide ones pass
      // the listener. Both are kept, keyed apart.
      const fn = (typeof b === 'function' ? b : a) as Listener;
      if (typeof fn !== 'function') return;
      const key = typeof b === 'function' ? `${type}:${String(a)}` : type;
      listeners.set(key, [...(listeners.get(key) ?? []), fn]);
    }),
    off: vi.fn((type: string, a: unknown, b?: unknown) => {
      const target = (typeof b === 'function' ? b : a) as Listener;
      if (typeof target !== 'function') return;
      const key = typeof b === 'function' ? `${type}:${String(a)}` : type;
      listeners.set(
        key,
        (listeners.get(key) ?? []).filter((fn) => fn !== target)
      );
    }),
    getCanvas: vi.fn(() => ({ style: {} })),
    queryRenderedFeatures: vi.fn(() => []),
  };
  const fire = (type: string, event: unknown, layer?: string) =>
    (listeners.get(layer === undefined ? type : `${type}:${layer}`) ?? []).forEach((fn) =>
      fn(event)
    );
  return { map, fire };
}

function register(onUserInteraction: () => void) {
  const { map, fire } = fakeMap();
  const cleanup = registerFleetMapInteractions({
    mapInstance: map as unknown as MaplibreMap,
    popupRef: { current: null },
    vehicleMapRef: { current: new Map() },
    onUserInteraction,
  });
  return { fire, cleanup };
}

describe('registerFleetMapInteractions', () => {
  it('ignores the camera moves the map makes on its own behalf', () => {
    const onUserInteraction = vi.fn();
    const { fire } = register(onUserInteraction);

    fire('zoomstart', { ...APP_CAMERA_MOVE });
    fire('pitchstart', { ...APP_CAMERA_MOVE });

    expect(onUserInteraction).not.toHaveBeenCalled();
  });

  it('treats every other camera move as the viewer taking over', () => {
    const onUserInteraction = vi.fn();
    const { fire } = register(onUserInteraction);

    // A drag, and the app's own zoom button — which is programmatic, and still
    // the viewer deciding where to look.
    fire('dragstart', { originalEvent: new MouseEvent('mousedown') });
    fire('zoomstart', {});

    expect(onUserInteraction).toHaveBeenCalledTimes(2);
  });

  it('stops listening once cleaned up', () => {
    const onUserInteraction = vi.fn();
    const { fire, cleanup } = register(onUserInteraction);

    cleanup();
    fire('zoomstart', {});

    expect(onUserInteraction).not.toHaveBeenCalled();
  });
});

describe('unit selection', () => {
  const vehicle = { id: 'v1', name: 'Truck 021', status: 'moving' };
  const feature = {
    properties: { id: 'v1' },
    geometry: { type: 'Point', coordinates: [21.01, 52.22] },
  };

  function selectables() {
    const { map, fire } = fakeMap();
    const popup = {
      setLngLat: vi.fn((_lngLat: unknown) => popup),
      setDOMContent: vi.fn((_node: unknown) => popup),
      addTo: vi.fn((_map: unknown) => popup),
      remove: vi.fn(),
    };
    const vehicles = new Map([['v1', vehicle]]);
    const onSelectVehicle = vi.fn();
    (map.queryRenderedFeatures as ReturnType<typeof vi.fn>).mockReturnValue([feature]);
    registerFleetMapInteractions({
      mapInstance: map as unknown as MaplibreMap,
      popupRef: { current: popup as never },
      vehicleMapRef: { current: vehicles as never },
      onUserInteraction: vi.fn(),
      onSelectVehicle,
    });
    return { fire, popup, onSelectVehicle };
  }

  it('opens the panel on click instead of the card', () => {
    const { fire, popup, onSelectVehicle } = selectables();

    fire('click', { point: [0, 0] }, 'unclustered-point');

    expect(onSelectVehicle).toHaveBeenCalledWith('v1');
    expect(popup.setDOMContent).not.toHaveBeenCalled();
    expect(popup.remove).toHaveBeenCalled();
  });

  it('shows a name tooltip on hover and takes it away after', () => {
    const { fire, popup } = selectables();

    fire('mouseenter', { point: [0, 0] }, 'unclustered-point');

    expect(popup.setDOMContent).toHaveBeenCalledOnce();
    const calls = popup.setDOMContent.mock.calls;
    expect(calls).toHaveLength(1);
    const [node] = calls[0] ?? [];
    expect((node as HTMLElement).textContent).toContain('Truck 021');

    fire('mouseleave', {}, 'unclustered-point');
    expect(popup.remove).toHaveBeenCalled();
  });
});
