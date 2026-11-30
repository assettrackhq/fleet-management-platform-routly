import type { AssetClass } from '@routly/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { statusTextClass } from '@/lib/vehicleStatusColors';

/**
 * Vehicle status, as a chip and as a bare dot.
 *
 * The status-to-colour mapping lives in `lib/vehicleStatusColors`, beside the
 * shared hex the map markers and the mobile app use. The dot reads the
 * `text-status-*` class from there and paints `bg-current`, so it follows the
 * theme the way the chip does; an inline hex would keep the light-mode hue in
 * dark mode and disagree with the chip beside it.
 *
 * The chip is the house `Badge`, toned by the state rather than by a dot.
 */

type VehicleStatus = 'moving' | 'idle' | 'stopped' | 'offline';

/**
 * Labels live under `status.*`; anything else the API sends reads as itself.
 *
 * An asset with no engine gets the second table: "idling" is not a state a
 * trailer can be in, and "stopped" is the wrong word for a container.
 */
function useStatusLabel(status: string, assetClass?: AssetClass): string {
  const { t } = useTranslation();
  const table = assetClass === 'UNPOWERED' ? 'status.towed' : 'status';
  return t(`${table}.${status}` as 'status.moving', { defaultValue: status });
}

/** A pulse says "this is happening now". Only one of the four states is. */
const isLive = (status: string) => status === 'moving';

interface StatusBadgeProps {
  status: string;
  assetClass?: AssetClass;
  /** Read after the label, such as how long the vehicle has been in this state. */
  suffix?: ReactNode;
  className?: string;
}

/** FleetSight's chip: the state's own tone washed in behind its label. */
const STATUS_VARIANT = {
  moving: 'success',
  idle: 'warning',
  stopped: 'secondary',
  offline: 'destructive',
} as const;

export function StatusBadge({ status, assetClass, suffix, className }: StatusBadgeProps) {
  const variant = STATUS_VARIANT[status as VehicleStatus] ?? 'secondary';
  const label = useStatusLabel(status, assetClass);
  return (
    <Badge variant={variant} className={className}>
      {label}
      {suffix ? <span className="font-normal opacity-80">{suffix}</span> : null}
    </Badge>
  );
}

interface StatusDotProps {
  status: string;
  assetClass?: AssetClass;
  size?: 'sm' | 'md';
  className?: string;
}

/** The dot alone, for rows too dense to carry a label. */
export function StatusDot({ status, assetClass, size = 'md', className }: StatusDotProps) {
  const label = useStatusLabel(status, assetClass);
  return (
    <span
      title={label}
      className={cn(
        'inline-block shrink-0 rounded-full bg-current',
        statusTextClass(status),
        size === 'sm' ? 'size-2' : 'size-2.5',
        isLive(status) && 'animate-pulse',
        className
      )}
    />
  );
}
