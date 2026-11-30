import {
  Bell,
  Car,
  Eye,
  Fuel,
  Gauge,
  type LucideIcon,
  MapPin,
  Navigation,
  Pause,
  SquareParking,
  TriangleAlert,
  WifiOff,
} from 'lucide-react';

/** The icons Event setup's Display tab offers, by the name it stores. */
export const STATE_ICONS = {
  navigation: Navigation,
  pause: Pause,
  'square-parking': SquareParking,
  'wifi-off': WifiOff,
  'map-pin': MapPin,
  bell: Bell,
  fuel: Fuel,
  gauge: Gauge,
  car: Car,
  eye: Eye,
  alert: TriangleAlert,
} as const satisfies Record<string, LucideIcon>;

export type StateIconName = keyof typeof STATE_ICONS;

/** A stored icon name as its glyph; null for none or a name no longer offered. */
export function stateIcon(name: string | null | undefined): LucideIcon | null {
  return name && name in STATE_ICONS ? STATE_ICONS[name as StateIconName] : null;
}
