import type { RouteColors } from '@/components/map/routeStyle';
import type { PlaybackPoint } from '@/hooks/usePlayback';
import type { TrackPoint } from '@/lib/api';

/**
 * The moving vehicle on the playback map: the badge that is drawn for it, and
 * the direction it should be pointing.
 *
 * Split out of `PlaybackMap` — geometry and DOM construction have nothing to do
 * with the component's lifecycle, and together they were more than a third of a
 * file already past the project's size limit.
 */

interface LatLonPoint {
  lat: number;
  lon: number;
}

function normalizeBearing(value: number): number {
  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function calculateBearing(from: LatLonPoint, to: LatLonPoint): number | null {
  const dLat = Math.abs(to.lat - from.lat);
  const dLon = Math.abs(to.lon - from.lon);
  if (dLat < 1e-7 && dLon < 1e-7) return null;

  const fromLat = (from.lat * Math.PI) / 180;
  const toLat = (to.lat * Math.PI) / 180;
  const deltaLon = ((to.lon - from.lon) * Math.PI) / 180;

  const y = Math.sin(deltaLon) * Math.cos(toLat);
  const x =
    Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(deltaLon);

  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return normalizeBearing(bearing);
}

function createTruckSvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke-width', '2');
  svg.style.transform = 'rotate(-90deg)';
  svg.style.transformOrigin = 'center';

  const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path1.setAttribute('d', 'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2');

  const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path2.setAttribute('d', 'M15 18H9');

  const path3 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path3.setAttribute(
    'd',
    'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14'
  );

  const circle1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle1.setAttribute('cx', '17');
  circle1.setAttribute('cy', '18');
  circle1.setAttribute('r', '2');

  const circle2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle2.setAttribute('cx', '7');
  circle2.setAttribute('cy', '18');
  circle2.setAttribute('r', '2');

  svg.appendChild(path1);
  svg.appendChild(path2);
  svg.appendChild(path3);
  svg.appendChild(circle1);
  svg.appendChild(circle2);

  return svg;
}

/**
 * Colours the badge from the route style: filled with the travelled colour it
 * leads, ringed and drawn in the casing that keeps the route readable on the
 * current basemap.
 */
function paintPlaybackMarker(el: HTMLElement, colors: RouteColors): void {
  const wrapper = el.firstElementChild as HTMLElement | null;
  if (!wrapper) return;
  wrapper.style.background = colors.traveled;
  wrapper.style.borderColor = colors.casing;
  wrapper.querySelector('svg')?.setAttribute('stroke', colors.casing);
}

export function createPlaybackMarkerElement(colors: RouteColors): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = '32px';
  el.style.height = '32px';
  el.style.transition = 'transform 0.15s linear';

  const wrapper = document.createElement('div');
  wrapper.style.cssText = `
    width: 32px;
    height: 32px;
    border: 2px solid;
    border-radius: 50%;
    box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  wrapper.appendChild(createTruckSvg());
  el.appendChild(wrapper);
  paintPlaybackMarker(el, colors);

  return el;
}

export function resolvePlaybackBearing(
  track: TrackPoint[],
  currentIndex: number,
  currentPoint: PlaybackPoint,
  fallback: number
): number {
  const prev = currentIndex > 0 ? track[currentIndex - 1] : null;
  const next = currentIndex < track.length - 1 ? track[currentIndex + 1] : null;

  if (prev) {
    const bearing = calculateBearing(prev, currentPoint);
    if (bearing !== null) return bearing;
  }

  if (next) {
    const bearing = calculateBearing(currentPoint, next);
    if (bearing !== null) return bearing;
  }

  if (isFiniteNumber(currentPoint.course)) return normalizeBearing(currentPoint.course);

  const currentTrackPoint = track[Math.min(currentIndex, track.length - 1)];
  if (currentTrackPoint && isFiniteNumber(currentTrackPoint.course)) {
    return normalizeBearing(currentTrackPoint.course);
  }

  return fallback;
}
