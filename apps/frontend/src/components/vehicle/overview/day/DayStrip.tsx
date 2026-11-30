import { useTranslation } from 'react-i18next';
import { formatDuration } from '@/lib/formatters';
import { formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { type DaySegment, SEGMENT_FILL, type SegmentKind } from './segments';

const KINDS: SegmentKind[] = ['moving', 'idle', 'parking', 'nodata'];
const HOURS = [0, 6, 12, 18, 24];

interface DayStripProps {
  segments: DaySegment[];
  /** Local midnight and the next one, in ms. */
  bounds: { start: number; end: number };
}

/**
 * Twenty-four hours as one bar: moving, idling, parked, and no data. The part
 * of today still to come is left empty, so "now" is where the colour stops.
 */
export function DayStrip({ segments, bounds }: DayStripProps) {
  const { t } = useTranslation();
  const span = bounds.end - bounds.start;
  const totals = new Map<SegmentKind, number>();
  for (const segment of segments) {
    totals.set(segment.kind, (totals.get(segment.kind) ?? 0) + segment.end - segment.start);
  }
  const summary = KINDS.filter((kind) => totals.has(kind))
    .map(
      (kind) =>
        `${t(`vehiclePage.day.kind.${kind}`)} ${formatDuration((totals.get(kind) ?? 0) / 1000)}`
    )
    .join(', ');

  return (
    <div className="space-y-1">
      <div
        role="img"
        aria-label={summary || t('vehiclePage.day.empty')}
        className="relative h-5 overflow-hidden rounded-md bg-muted/50"
      >
        {segments.map((segment) => (
          <div
            key={segment.start}
            title={`${t(`vehiclePage.day.kind.${segment.kind}`)} · ${formatTime(segment.start)}–${formatTime(segment.end)}`}
            className={cn('absolute inset-y-0', SEGMENT_FILL[segment.kind])}
            style={{
              left: `${((segment.start - bounds.start) / span) * 100}%`,
              width: `${((segment.end - segment.start) / span) * 100}%`,
            }}
          />
        ))}
      </div>
      <div className="flex justify-between text-2xs text-muted-foreground tabular-nums">
        {HOURS.map((hour) => (
          <span key={hour}>{String(hour).padStart(2, '0')}</span>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {KINDS.filter((kind) => totals.has(kind)).map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-sm', SEGMENT_FILL[kind])} />
            {t(`vehiclePage.day.kind.${kind}`)}
            <span className="tabular-nums text-foreground">
              {formatDuration((totals.get(kind) ?? 0) / 1000)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
