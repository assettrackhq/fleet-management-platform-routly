import type { AssetClass } from '@routly/shared/telemetry';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, StatusDot } from '@/components/ui';
import { statusLabelKey } from '@/lib/vehicle';
import type { VehicleStatus as VehicleStatusType } from '@/types';

/**
 * A vehicle's status, as a badge.
 *
 * The words come from the locale files rather than from `@routly/shared`: that
 * package describes what the API sends, and "Stopped" is an interface decision
 * — the API's own word for it is `parked`, which is a value, not a label.
 *
 * Which words depends on the asset: a trailer is in motion or at rest, and
 * cannot idle. Pass `assetClass` wherever it is known; without it the badge
 * speaks of engines, which is right for most of a fleet.
 */

/**
 * The badge's tint, which is a judgement rather than a colour lookup: `danger`
 * is for the status somebody has to do something about.
 *
 * These were the wrong way round — a parked vehicle tinted as a problem and a
 * silent one as unremarkable — so the pill argued with the dot inside it. A
 * vehicle at rest is doing what it is meant to; one that has stopped reporting
 * is the one nobody can account for.
 */
const statusVariants: Record<VehicleStatusType, 'success' | 'warning' | 'default' | 'danger'> = {
  moving: 'success',
  idle: 'warning',
  parked: 'default',
  offline: 'danger',
};

interface VehicleStatusProps {
  status: VehicleStatusType;
  assetClass?: AssetClass;
  size?: 'sm' | 'md' | 'lg';
}

function VehicleStatusBadgeRow({ status, assetClass, size = 'md' }: VehicleStatusProps) {
  const { t } = useTranslation();

  return (
    <Badge
      label={t(statusLabelKey(status, assetClass))}
      variant={statusVariants[status]}
      size={size}
      leftIcon={<StatusDot status={status} size="sm" />}
    />
  );
}

export const VehicleStatusBadge = memo(VehicleStatusBadgeRow);
