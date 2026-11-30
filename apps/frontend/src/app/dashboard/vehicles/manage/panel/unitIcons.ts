import {
  Ambulance,
  Bus,
  Car,
  Caravan,
  Container,
  Forklift,
  type LucideIcon,
  Tractor,
  Truck,
  Van,
} from 'lucide-react';

/** The icons a unit may be drawn with; the key is what `Vehicle.icon` stores. */
export const UNIT_ICONS = {
  car: Car,
  van: Van,
  truck: Truck,
  bus: Bus,
  trailer: Caravan,
  tractor: Tractor,
  forklift: Forklift,
  container: Container,
  ambulance: Ambulance,
} as const satisfies Record<string, LucideIcon>;

export type UnitIconKey = keyof typeof UNIT_ICONS;

export const UNIT_ICON_KEYS = Object.keys(UNIT_ICONS) as UnitIconKey[];
