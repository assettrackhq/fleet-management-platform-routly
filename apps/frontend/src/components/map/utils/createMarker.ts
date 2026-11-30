import type { MapVehicleRow } from '../types';
import { getStatusColor } from './statusColor';

/**
 * Marker for a single vehicle, matching the fleet map's visual language: an
 * arrow pointing where the vehicle is heading, a status dot, and the name
 * underneath.
 *
 * The rotation is applied to the arrow alone, not to the surface around it —
 * the previous version spun the whole badge, so a vehicle driving south was
 * drawn as an upside-down truck.
 */

/** Filled circle, for a vehicle whose direction of travel is not meaningful. */
function createDotSvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '12');
  circle.setAttribute('cy', '12');
  circle.setAttribute('r', '9');
  svg.appendChild(circle);
  return svg;
}

function createArrowSvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  // Chevron pointing at 12 o'clock, so a rotation equals a compass bearing.
  path.setAttribute('d', 'M12 2 L20 21 L12 16.5 L4 21 Z');
  svg.appendChild(path);

  return svg;
}

/** Everything the marker needs to redraw itself when the vehicle's data moves on. */
export interface VehicleMarkerElement {
  root: HTMLDivElement;
  update: (vehicle: MapVehicleRow) => void;
}

export function createMarkerElement(vehicle: MapVehicleRow): VehicleMarkerElement {
  const root = document.createElement('div');
  root.className = 'vehicle-marker flex cursor-pointer flex-col items-center gap-1';

  const badge = document.createElement('div');
  badge.className =
    'relative flex h-9 w-9 items-center justify-center rounded-full border border-border ' +
    'bg-background/95 shadow-lg backdrop-blur-sm transition-transform';

  const arrow = createArrowSvg();
  arrow.style.transition = 'transform 0.3s ease-out';
  const still = createDotSvg();

  const dot = document.createElement('span');
  dot.className = 'absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-background';

  badge.append(arrow, still, dot);

  const label = document.createElement('div');
  label.className =
    'max-w-[140px] truncate rounded-md border border-border bg-background/95 px-2 py-0.5 ' +
    'text-[11px] font-medium text-foreground shadow-xs backdrop-blur-sm';

  root.append(badge, label);

  const update = (next: MapVehicleRow) => {
    const color = getStatusColor(next.status);
    arrow.style.color = color;
    still.style.color = color;
    dot.style.backgroundColor = color;

    // A stopped vehicle still reports its last course, so an arrow would claim
    // a direction of travel that no longer exists — and one pointing north
    // would be a confident lie. The fleet map already draws a plain dot in that
    // case; this keeps the two maps saying the same thing.
    const isMoving = next.status === 'moving' && typeof next.heading === 'number';
    arrow.style.display = isMoving ? '' : 'none';
    still.style.display = isMoving ? 'none' : '';
    if (isMoving) arrow.style.transform = `rotate(${next.heading}deg)`;

    label.textContent = next.name;
  };

  update(vehicle);

  root.addEventListener('mouseenter', () => {
    badge.style.transform = 'scale(1.1)';
  });
  root.addEventListener('mouseleave', () => {
    badge.style.transform = '';
  });

  return { root, update };
}
