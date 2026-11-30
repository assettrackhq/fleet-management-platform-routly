import i18n from '@/i18n';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { getStatusColor } from '@/lib/vehicleStatusColors';

/**
 * The card shown when a vehicle is clicked on any map.
 *
 * There were two of these — one for the fleet map, one for the single-vehicle
 * map — and they had drifted into different layouts, different fields and two
 * names for the same link ("View Details →" and "Open vehicle →"). The same
 * vehicle looked like two different things depending on which map you happened
 * to click it on.
 *
 * Built as DOM rather than JSX because MapLibre owns the popup element and
 * wants a node, not a React tree. Colours come from the app's tokens, so the
 * card is not a bright rectangle punched through the dark theme.
 */

export interface PopupVehicle {
  id: string;
  name: string;
  plateNumber?: string | null;
  status: string;
  speed?: number | null;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  /** When the position was reported; shown whenever it is not the here and now. */
  lastSeen?: string | null;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function coordinateLine(vehicle: PopupVehicle): string | null {
  if (typeof vehicle.lat !== 'number' || typeof vehicle.lng !== 'number') return null;
  return `${vehicle.lat.toFixed(4)}, ${vehicle.lng.toFixed(4)}`;
}

/**
 * The card on a trip's start and end pins.
 *
 * DOM rather than a string of HTML: the address is whatever the geocoder
 * returned, and `setHTML` would render it as markup.
 */
export function createEndpointPopup(title: string, address?: string | null): HTMLElement {
  const card = el('div', 'text-xs leading-snug text-foreground');
  card.appendChild(el('strong', 'block font-semibold', title));
  card.appendChild(el('span', 'text-muted-foreground', address || ''));
  return card;
}

export interface VehiclePopupOptions {
  /**
   * Navigate in-app instead of following the href. MapLibre owns the popup, so
   * without this the link is a plain anchor and opening a vehicle reloads the
   * whole application.
   */
  onOpen?: (vehicleId: string) => void;
}

export function createVehiclePopup(
  vehicle: PopupVehicle,
  { onOpen }: VehiclePopupOptions = {}
): HTMLAnchorElement {
  // The whole card is the link. Wrapping the name and the status only would
  // leave "Open vehicle →" — the line that says what to click — as an
  // inert div two rows below the one part that would work.
  const link = document.createElement('a');
  link.href = `/dashboard/vehicles/${vehicle.id}`;
  link.className = 'block min-w-[200px] max-w-[260px] cursor-pointer no-underline';

  // Header: the identity of the thing, on one line.
  const header = el('div', 'flex items-center gap-1.5');
  const dot = el('span', 'inline-block size-1.5 shrink-0 rounded-full');
  dot.style.backgroundColor = getStatusColor(vehicle.status);
  header.append(dot, el('span', 'truncate text-xs font-semibold text-foreground', vehicle.name));
  if (vehicle.plateNumber) {
    header.append(
      el(
        'span',
        'ml-auto shrink-0 rounded-md border border-border px-1 py-px font-mono text-2xs text-muted-foreground',
        vehicle.plateNumber
      )
    );
  }
  link.append(header);

  /*
   * The readings, as a label/value grid rather than as a paragraph.
   *
   * Four lines of running text — status, then speed, then a place, then an
   * age — would each have to say what they are in words. A
   * two-column grid says it once in the label column at 10px and gives the
   * value column the width, which is the same layout the fleet table uses and
   * the reason a reader can find the speed without reading the card.
   */
  // The third slot says whether the value is a word to be capitalised or a
  // reading to be left alone: `capitalize` on the whole column turned
  // "54 km/h" into "54 Km/H" and "3 min ago" into "3 Min Ago".
  const rows: [string, string, boolean?][] = [];
  const status = i18n.exists(`status.${vehicle.status}`)
    ? i18n.t(`status.${vehicle.status}` as 'status.moving')
    : vehicle.status;
  rows.push([i18n.t('common.status'), status, true]);
  if (typeof vehicle.speed === 'number') {
    rows.push([i18n.t('fleet.sensors.speed'), formatSpeed(vehicle.speed)]);
  }

  // Where it is, in words if we have them and in numbers if we do not.
  const place = vehicle.location || coordinateLine(vehicle);
  if (place) rows.push([i18n.t('fleet.location'), place]);

  // A dot on the map says nothing about its age, and the fleet map can show a
  // position from months ago — a tracker whose telemetry has aged out still has
  // a last known place. Say how old it is unless it is current.
  const age = vehicle.lastSeen ? formatTimeAgo(vehicle.lastSeen) : null;
  if (age && age !== i18n.t('format.timeAgo.justNow')) rows.push([i18n.t('fleet.lastSeen'), age]);

  const grid = el('dl', 'mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5');
  for (const [label, value, isWord] of rows) {
    grid.append(
      el('dt', 'text-2xs uppercase tracking-wider text-muted-foreground', label),
      el(
        'dd',
        `truncate text-right text-xs tabular-nums text-foreground${isWord ? ' capitalize' : ''}`,
        value
      )
    );
  }
  link.append(grid);

  link.append(
    el(
      'div',
      'mt-1.5 border-t border-border pt-1.5 text-2xs font-medium text-accent',
      i18n.t('fleet.openVehicle')
    )
  );

  if (onOpen) {
    link.addEventListener('click', (event) => {
      // Leave the modified clicks alone: a middle click or ⌘-click means
      // "open this somewhere else", which is the browser's job.
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.button !== 0) return;
      event.preventDefault();
      onOpen(vehicle.id);
    });
  }

  return link;
}

/**
 * What a hovered marker says: the name and the status, nothing more.
 *
 * Clicking a marker opens the unit panel beside the map, and the panel is
 * where the readings live — so the hover stays a tooltip rather than growing
 * into a second card. One line, pointer-transparent so the
 * map keeps receiving the mouse that is already over it.
 */
export function createVehicleTooltip(vehicle: Pick<PopupVehicle, 'name' | 'status'>): HTMLElement {
  const tip = el(
    'div',
    'pointer-events-none rounded-md border border-border bg-card px-2 py-1 shadow-md'
  );
  const header = el('div', 'flex items-center gap-1.5');
  const dot = el('span', 'inline-block size-1.5 shrink-0 rounded-full');
  dot.style.backgroundColor = getStatusColor(vehicle.status);
  header.append(
    dot,
    el('span', 'whitespace-nowrap text-xs font-semibold text-foreground', vehicle.name)
  );
  tip.append(header);
  return tip;
}
