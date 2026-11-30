import {
  Activity,
  AlertTriangle,
  Clock,
  Fuel,
  Gauge,
  type LucideIcon,
  MapPin,
  Thermometer,
} from 'lucide-react';
import type { Severity } from '@/lib/api';

/**
 * How loud each severity is drawn. The row's tile and chip carry it, so a
 * critical fuel drop reads as one before its title does; low stays grey, so
 * the colour still means something when most of the list is low.
 */
export const SEVERITY_TONE: Record<Severity, { tile: string; chip: string; dot: string }> = {
  CRITICAL: { tile: 'bg-error/12 text-error', chip: 'bg-error/12 text-error', dot: 'bg-error' },
  HIGH: {
    tile: 'bg-warning/12 text-warning',
    chip: 'bg-warning/12 text-warning',
    dot: 'bg-warning',
  },
  MEDIUM: { tile: 'bg-info/12 text-info', chip: 'bg-info/12 text-info', dot: 'bg-info' },
  LOW: {
    tile: 'bg-muted text-muted-foreground',
    chip: 'bg-muted text-muted-foreground',
    dot: 'bg-muted-foreground',
  },
};

/** Most severe first, the order the filter lists them in. */
export const SEVERITIES: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const TYPE_ICONS: [prefix: string, icon: LucideIcon][] = [
  ['SPEEDING', Gauge],
  ['HARSH', Activity],
  ['FUEL', Fuel],
  ['GEOFENCE', MapPin],
  ['IDLE', Clock],
  ['TEMPERATURE', Thermometer],
];

/** The glyph for an alert's kind, by the family its event code belongs to. */
export function alertTypeIcon(type: string): LucideIcon {
  return TYPE_ICONS.find(([prefix]) => type.startsWith(prefix))?.[1] ?? AlertTriangle;
}
