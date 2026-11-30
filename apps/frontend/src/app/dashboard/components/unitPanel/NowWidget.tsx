import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { LiveVehicle } from '@/lib/api';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { stateBadgeClass } from '@/lib/stateAppearance';

interface NowWidgetProps {
  live: LiveVehicle | undefined;
  towed: boolean;
}

/**
 * What the unit is doing right now: active states, speed, address, last
 * message, driver and driving-since. The state chip itself sits in the
 * panel header, beside the unit's name.
 *
 * Fed by the fifteen-second live poll (the stream in #81 replaces the
 * transport, not this view). A towed asset shows no driver line — there is
 * nobody behind the wheel to name.
 */
export function NowWidget({ live, towed }: NowWidgetProps) {
  const { t } = useTranslation();
  const now = new Date(useNow(15_000));

  if (!live) {
    return <p className="text-sm text-muted-foreground">{t('fleet.unitPanel.empty')}</p>;
  }

  const driver = live.currentDriver ?? live.driver ?? null;
  // The static pairing has no `since`; only the live assignment does. The
  // index signature on the SDK type defeats `in`-narrowing, so read it
  // defensively instead.
  const drivingSince =
    driver && typeof (driver as { since?: unknown }).since === 'string'
      ? ((driver as { since?: string }).since as string)
      : null;
  const states = live.activeStates ?? [];
  // The header's chip already says moving/idling/parked/offline; the row
  // below names what else is on (in geofence, door open), not the same thing
  // twice.
  const statusSlug =
    live.status === 'idle' ? 'idling' : live.status === 'parked' ? 'parked' : live.status;
  const otherStates = states.filter((state) => state.slug !== statusSlug).slice(0, 3);

  return (
    <div className="space-y-2.5">
      {otherStates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {otherStates.map((state) => (
            <span
              key={state.slug}
              className={`rounded-md px-1.5 py-0.5 text-2xs font-medium ${stateBadgeClass(state.color)}`}
            >
              {state.name}
            </span>
          ))}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt className="text-2xs text-muted-foreground">{t('fleet.sensors.speed')}</dt>
          <dd className="text-sm font-medium text-foreground tabular-nums">
            {typeof live.sensors?.speed === 'number' ? formatSpeed(live.sensors.speed) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-2xs text-muted-foreground">{t('fleet.lastSeen')}</dt>
          <dd className="text-sm text-foreground tabular-nums">
            {live.lastSeen ? (formatTimeAgo(live.lastSeen, now) ?? '—') : '—'}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-2xs text-muted-foreground">{t('fleet.location')}</dt>
          <dd className="truncate text-sm text-foreground" title={live.place?.label ?? undefined}>
            {live.place?.label ?? '—'}
          </dd>
        </div>
        {!towed && (
          <div className="col-span-2">
            <dt className="text-2xs text-muted-foreground">{t('common.driver')}</dt>
            <dd className="truncate text-sm text-foreground">
              {driver ? (
                <Link
                  to="/dashboard/drivers/$id"
                  params={{ id: driver.id }}
                  className="text-accent hover:underline"
                >
                  {driver.name}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
        )}
        {drivingSince && (
          <div className="col-span-2">
            <dt className="text-2xs text-muted-foreground">{t('fleet.drivingSince')}</dt>
            <dd className="text-sm text-foreground tabular-nums">
              {formatTimeAgo(drivingSince, now) ?? '—'}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
