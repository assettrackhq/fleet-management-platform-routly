import { Link } from '@tanstack/react-router';
import { Hand, KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { LiveEvent, PlaceName, SensorChannel } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { formatSensorValue } from '@/lib/sensorLabels';
import type { VehicleRow } from '@/lib/transformers';
import { cn } from '@/lib/utils';

/**
 * Every "nothing here" in the table looks the same, on purpose.
 *
 * None of the cells in this file set their own size. The table sets
 * 11px once and they inherit it; if each declared `text-sm`, the table's own
 * size would be overridden in every single column and the density would live
 * in nine places instead of one.
 */
function Blank() {
  return <span className="text-muted-foreground">—</span>;
}

export function SensorCell({
  channel,
  value,
}: {
  channel: SensorChannel;
  value: number | boolean | null | undefined;
}) {
  const { t } = useTranslation();

  if (value === null || value === undefined) return <Blank />;

  if (typeof value === 'boolean') {
    return (
      <span className={cn(value ? 'text-success' : 'text-muted-foreground')}>
        {formatSensorValue(t, value, channel)}
      </span>
    );
  }

  return (
    <span className="tabular-nums text-foreground">{formatSensorValue(t, value, channel)}</span>
  );
}

/**
 * How long ago the vehicle last spoke. Amber past an hour and red past a day:
 * the number alone does not tell an operator scanning fifty rows which ones to
 * worry about.
 */
export function LastSeenCell({ timestamp }: { timestamp?: string | null }) {
  const now = useNow();

  if (!timestamp) return <Blank />;

  const label = formatTimeAgo(timestamp, new Date(now));
  if (!label) return <Blank />;

  const ageMs = now - new Date(timestamp).getTime();
  const tone =
    ageMs > 24 * 60 * 60 * 1000
      ? 'text-error'
      : ageMs > 60 * 60 * 1000
        ? 'text-warning'
        : 'text-muted-foreground';

  return <span className={cn('tabular-nums', tone)}>{label}</span>;
}

export function LastEventCell({ event }: { event?: LiveEvent | null }) {
  const now = useNow();
  const eventLabel = useEventTypeLabel();

  if (!event) return <Blank />;

  const when = formatTimeAgo(event.timestamp, new Date(now));

  // One line, not two. Stacking the age under the event name made this the
  // tallest cell in the table, and every row in the fleet list was sized by it
  // — 48px each, for a word and a timestamp that fit side by side.
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-foreground">{eventLabel(event.type)}</span>
      {when && <span className="text-2xs text-muted-foreground tabular-nums">{when}</span>}
    </span>
  );
}

/**
 * Where the vehicle is, in words. A geofence name is set in the foreground
 * colour because the fleet chose it; a geocoded address stays muted, since it
 * is a guess about a coordinate and is sometimes wrong by a building.
 */
export function PlaceCell({ place }: { place?: PlaceName | null }) {
  if (!place) return <Blank />;

  return (
    <span
      className={cn(place.source === 'geofence' ? 'text-foreground' : 'text-muted-foreground')}
      title={place.label}
    >
      <span className="block max-w-[16rem] truncate">{place.label}</span>
    </span>
  );
}

/**
 * Where the vehicle is, as numbers. Four decimals is about eleven metres —
 * the width of the road — and a coordinate pair is pasted into a map, never
 * read aloud, so it is not localised: a decimal comma is not a number any map
 * accepts.
 */
export function CoordsCell({ lat, lon }: { lat?: number | null; lon?: number | null }) {
  if (typeof lat !== 'number' || typeof lon !== 'number') return <Blank />;
  return (
    <span className="tabular-nums text-muted-foreground">
      {lat.toFixed(4)}, {lon.toFixed(4)}
    </span>
  );
}

/** The latest reported speed. Blank when the tracker has not sent one. */
export function SpeedCell({ speed }: { speed?: number | null }) {
  if (typeof speed !== 'number') return <Blank />;
  return <span className="tabular-nums text-foreground">{formatSpeed(speed)}</span>;
}

type CurrentDriver = NonNullable<VehicleRow['currentDriver']>;

/**
 * Who is behind the wheel right now, and how the screen knows: a key card, a
 * person's hand, or the default pairing. The chip opens the driver; the icon
 * carries the source for the tooltip readers and the colour-blind alike.
 */
export function DriverCell({ current }: { current?: CurrentDriver | null }) {
  const { t } = useTranslation();

  if (!current) return <Blank />;

  // `title` alone is a tooltip: a bare span has no role, so the name never
  // reaches a screen reader — and this icon is the only thing on the row that
  // says a key card rather than a person's hand put them there.
  const [Icon, label] =
    current.source === 'DEVICE_KEY'
      ? ([KeyRound, t('fleet.driverSourceKey')] as const)
      : ([Hand, t('fleet.driverSourceManual')] as const);
  const source = (
    <span role="img" aria-label={label} title={label}>
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
    </span>
  );

  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <Link
        to="/dashboard/drivers/$id"
        params={{ id: current.id }}
        className="text-foreground transition-colors hover:text-accent"
        onClick={(event) => event.stopPropagation()}
      >
        {current.name}
      </Link>
      {source}
    </span>
  );
}

/**
 * How long the current stint has lasted: relative, with the absolute moment
 * on hover. A static default has no start, so it shows nothing rather than
 * the age of the pairing.
 */
export function DrivingSinceCell({ current }: { current?: CurrentDriver | null }) {
  const now = useNow();

  if (!current?.since) return <Blank />;

  const label = formatTimeAgo(current.since, new Date(now));
  if (!label) return <Blank />;

  return (
    <span
      className="whitespace-nowrap tabular-nums text-muted-foreground"
      title={formatDateTime(new Date(current.since), DATETIME_SECONDS)}
    >
      {label}
    </span>
  );
}
