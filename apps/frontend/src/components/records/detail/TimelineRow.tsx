import {
  Activity,
  Bell,
  FileText,
  Fuel,
  MapPin,
  Route,
  Truck,
  UserRound,
  Wrench,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { RecordType, TimelineItem } from '@/lib/api';
import { formatTimeAgo } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';

/** What a record's creation row shows when no person made it. */
const LIFECYCLE_ICONS = {
  'report-template': FileText,
  'event-type': Zap,
  trip: Route,
  activity: Activity,
  event: Bell,
  'fuel-event': Fuel,
  'maintenance-record': Wrench,
  vehicle: Truck,
  driver: UserRound,
} as const satisfies Record<RecordType, unknown>;

function initials(name: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value === '' ? '—' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function ChangeDetails({ item }: { item: TimelineItem }) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const entries = Object.entries(item.changes ?? {});
  if (entries.length === 0) return null;

  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        {t('records.timelineDetails')}
      </button>
      {open ? (
        <dl className="mt-1 space-y-1 rounded-md bg-secondary/50 px-3 py-2">
          {entries.map(([field, change]) => (
            <div key={field} className="flex flex-wrap items-baseline gap-x-2 text-xs">
              <dt className="font-medium text-foreground">{field}</dt>
              <dd className="text-muted-foreground line-through">{formatValue(change.from)}</dd>
              <dd className="text-foreground">→ {formatValue(change.to)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** One row: who, what, when — and the fields behind a change on demand. */
export function TimelineRow({
  item,
  text,
  type,
}: {
  item: TimelineItem;
  text: string;
  type?: RecordType;
}) {
  const now = useNow();
  const when = formatTimeAgo(item.at, new Date(now));
  // A creation nobody made by hand has no initials to show.
  const CreatedIcon =
    item.kind === 'lifecycle' && !item.actor?.name && type ? LIFECYCLE_ICONS[type] : null;

  return (
    <div className="flex gap-3">
      <div
        aria-hidden="true"
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-medium',
          item.kind === 'note'
            ? 'bg-accent/15 text-accent'
            : 'bg-secondary text-secondary-foreground'
        )}
      >
        {item.moment === 'geofence-enter' || item.moment === 'geofence-exit' ? (
          <MapPin className="h-4 w-4" />
        ) : CreatedIcon ? (
          <CreatedIcon className="h-4 w-4" />
        ) : (
          initials(item.actor?.name ?? null)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          {item.actor?.name ? (
            <span className="text-sm font-medium text-foreground">{item.actor.name}</span>
          ) : null}
          <span className="text-sm text-foreground">{text}</span>
          {when ? (
            <span
              className="text-xs tabular-nums text-muted-foreground"
              title={formatDateTime(new Date(item.at), DATETIME_SECONDS)}
            >
              {when}
            </span>
          ) : null}
        </div>
        {item.kind === 'change' ? <ChangeDetails item={item} /> : null}
      </div>
    </div>
  );
}
