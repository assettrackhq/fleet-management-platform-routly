import type { Map } from 'maplibre-gl';
import { statusColors } from './constants';

/**
 * Vehicle markers, drawn as arrows that point where the vehicle is heading.
 *
 * A plain dot tells you a vehicle is somewhere; an arrow tells you which way it
 * is going, which is the thing a dispatcher actually reads off the map. The
 * shapes are drawn into a canvas at startup rather than shipped as image files
 * so the fill can come from the same status palette the rest of the UI uses,
 * and so a retina screen gets a crisp marker instead of an upscaled sprite.
 */

const SIZE = 44;
const SCALE = 2; // Drawn at 2x, declared as 2x — MapLibre halves it on screen.

export const ARROW_ICON_PREFIX = 'vehicle-arrow-';
export const DOT_ICON_PREFIX = 'vehicle-dot-';

function createCanvas(): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE * SCALE;
  canvas.height = SIZE * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(SCALE, SCALE);
  return ctx;
}

/** A rounded chevron pointing at 12 o'clock; MapLibre rotates it to the course. */
function drawArrow(color: string): ImageData | null {
  const ctx = createCanvas();
  if (!ctx) return null;
  const c = SIZE / 2;

  ctx.beginPath();
  ctx.moveTo(c, c - 13);
  ctx.lineTo(c + 9.5, c + 12);
  ctx.lineTo(c, c + 6.5);
  ctx.lineTo(c - 9.5, c + 12);
  ctx.closePath();

  // White casing first, so the marker stays legible over dark and light basemaps
  // alike without needing a second layer.
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.fill();

  return ctx.getImageData(0, 0, SIZE * SCALE, SIZE * SCALE);
}

/** Fallback for a vehicle with no course — a heading of "somewhere" would lie. */
function drawDot(color: string): ImageData | null {
  const ctx = createCanvas();
  if (!ctx) return null;
  const c = SIZE / 2;

  ctx.beginPath();
  ctx.arc(c, c, 7, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.stroke();

  return ctx.getImageData(0, 0, SIZE * SCALE, SIZE * SCALE);
}

/**
 * Registers one arrow and one dot per icon key. Safe to call again after a
 * style change: MapLibre drops its image registry when the style reloads, and
 * adding an image that is somehow still there would throw.
 */
export function ensureVehicleIcons(mapInstance: Map, colors: Iterable<[string, string]>) {
  for (const [key, color] of colors) {
    const arrowId = `${ARROW_ICON_PREFIX}${key}`;
    const dotId = `${DOT_ICON_PREFIX}${key}`;

    if (!mapInstance.hasImage(arrowId)) {
      const arrow = drawArrow(color);
      if (arrow) mapInstance.addImage(arrowId, arrow, { pixelRatio: SCALE });
    }
    if (!mapInstance.hasImage(dotId)) {
      const dot = drawDot(color);
      if (dot) mapInstance.addImage(dotId, dot, { pixelRatio: SCALE });
    }
  }
}

/** The status icons, for a unit the live snapshot has no state for yet. */
export function registerVehicleIcons(mapInstance: Map) {
  ensureVehicleIcons(mapInstance, Object.entries(statusColors));
}
