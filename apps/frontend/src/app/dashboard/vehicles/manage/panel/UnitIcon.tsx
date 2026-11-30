import { Caravan, Truck } from 'lucide-react';
import { UNIT_ICONS, type UnitIconKey } from './unitIcons';

/** The stored icon, or the asset class's default when none (or an unknown one) is set. */
export function UnitIcon({
  icon,
  assetClass,
  className,
}: {
  icon?: string | null;
  assetClass?: string | null;
  className?: string;
}) {
  const Icon =
    icon && icon in UNIT_ICONS
      ? UNIT_ICONS[icon as UnitIconKey]
      : assetClass === 'UNPOWERED'
        ? Caravan
        : Truck;
  return <Icon className={className} aria-hidden="true" />;
}
