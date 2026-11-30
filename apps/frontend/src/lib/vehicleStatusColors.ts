// The narrow entry, not the barrel: `@routly/shared` re-exports every zod
// schema in the product, and this file only wants four hex values.
import { VehicleStatusColors } from '@routly/shared/telemetry';

export type VehicleStatus = 'moving' | 'idle' | 'stopped' | 'offline';

/**
 * The one place vehicle status becomes a colour.
 *
 * The colours come from `@routly/shared`, so the web app and the mobile app
 * cannot disagree again — they had, and a parked vehicle was alarm-red on one
 * and grey on the other, where red elsewhere in the product means "we have lost
 * contact with this tracker".
 *
 * Only the name is local: this UI says `stopped` where the API says `parked`.
 * Unifying that vocabulary is a separate, pending decision.
 */
export const VEHICLE_STATUS_COLORS: Record<VehicleStatus, string> = {
  moving: VehicleStatusColors.moving,
  idle: VehicleStatusColors.idle,
  stopped: VehicleStatusColors.parked,
  offline: VehicleStatusColors.offline,
};

export function getStatusColor(status: string): string {
  return VEHICLE_STATUS_COLORS[status as VehicleStatus] ?? VEHICLE_STATUS_COLORS.offline;
}

/**
 * The same four as text-colour classes, for a DOM mark that paints itself with
 * `bg-current` and so follows the theme. The hex above stays for what cannot
 * read a token: canvas markers and popups built outside React.
 */
const STATUS_TEXT_CLASS: Record<VehicleStatus, string> = {
  moving: 'text-status-moving',
  idle: 'text-status-idle',
  stopped: 'text-status-parked',
  offline: 'text-status-offline',
};

export function statusTextClass(status: string): string {
  return STATUS_TEXT_CLASS[status as VehicleStatus] ?? STATUS_TEXT_CLASS.offline;
}
