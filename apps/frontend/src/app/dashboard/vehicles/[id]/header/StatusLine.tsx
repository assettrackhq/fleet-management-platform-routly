import { Link } from '@tanstack/react-router';
import { MapPin, Radio, User } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import { formatSpeed, parseDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { freshnessTone, shortAge } from './statusSince';

export interface StatusLineProps {
  status?: string;
  speed: number | null;
  place: string | null;
  driver: { id: string; name: string } | null;
  lastSeen: string | null | undefined;
  /** A trailer has nobody behind the wheel, so it says nothing about a driver. */
  towed: boolean;
}

/**
 * One line that answers "where is it and what is it doing" (spec V3): speed ·
 * place · driver · how long ago the tracker last spoke. Each part drops out
 * when there is nothing to say, rather than reading "— · — · —".
 */
export function StatusLine({ status, speed, place, driver, lastSeen, towed }: StatusLineProps) {
  const { t } = useTranslation();
  // Seconds matter on this line, so it ticks faster than the page.
  const now = useNow(5_000);
  const seen = parseDate(lastSeen);
  const age = seen ? now - seen.getTime() : null;

  const parts: { key: string; node: ReactNode }[] = [];
  if (status === 'moving' && speed !== null) {
    parts.push({ key: 'speed', node: <span className="tabular-nums">{formatSpeed(speed)}</span> });
  }
  if (place) {
    parts.push({
      key: 'place',
      node: (
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="size-3.5 shrink-0" />
          <span className="truncate">{place}</span>
        </span>
      ),
    });
  }
  if (driver) {
    parts.push({
      key: 'driver',
      node: (
        <Link
          to="/dashboard/drivers/$id"
          params={{ id: driver.id }}
          className="inline-flex items-center gap-1 text-foreground hover:text-accent"
        >
          <User className="size-3.5 shrink-0" />
          {driver.name}
        </Link>
      ),
    });
  } else if (!towed) {
    parts.push({ key: 'driver', node: t('vehiclePage.noDriver') });
  }
  parts.push({
    key: 'contact',
    node: (
      <span className="inline-flex items-center gap-1">
        <Radio className={cn('size-3.5 shrink-0', age !== null && freshnessTone(age))} />
        {age !== null
          ? t('vehiclePage.contact', { age: shortAge(age, t) })
          : t('vehiclePage.neverReported')}
      </span>
    ),
  });

  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 ? <span aria-hidden="true">·</span> : null}
          {part.node}
        </Fragment>
      ))}
    </p>
  );
}
