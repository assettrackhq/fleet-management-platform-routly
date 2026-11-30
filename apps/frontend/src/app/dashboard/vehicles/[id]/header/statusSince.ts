import type { TFunction } from 'i18next';
import type { Activity, LiveVehicle } from '@/lib/api';

/** The interval that is the live status, by the calculators' slugs. */
const OPEN_INTERVAL: Record<LiveVehicle['status'], string[]> = {
  moving: ['trip'],
  idle: ['idle'],
  parked: ['parking', 'stop'],
  offline: [],
};

/**
 * Since when the vehicle has been doing what it is doing now: the start of the
 * open interval that matches its status, or for one that went quiet, its last
 * report. Null when nothing says — the badge then shows the status alone.
 */
export function statusSince(
  status: LiveVehicle['status'] | undefined,
  open: Activity[],
  lastSeen: string | null | undefined
): Date | null {
  if (!status) return null;
  if (status === 'offline') return lastSeen ? new Date(lastSeen) : null;
  const slugs = OPEN_INTERVAL[status];
  const match = open.find((activity) => activity.end === null && slugs.includes(activity.type));
  return match ? new Date(match.begin) : null;
}

/**
 * A short age — "12 s", "4 min", "3 h", "2 d" — for a line that has no room
 * for "less than a minute ago". Seconds count here: "on air 12 s ago" is the
 * difference between live and stale.
 */
export function shortAge(ms: number, t: TFunction): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return t('vehiclePage.age.seconds', { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('vehiclePage.age.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('vehiclePage.age.hours', { count: hours });
  return t('vehiclePage.age.days', { count: Math.floor(hours / 24) });
}

/** How fresh a report is, as a status colour: under five minutes, under an hour, older. */
export function freshnessTone(ms: number): string {
  if (ms < 5 * 60_000) return 'text-success';
  if (ms < 60 * 60_000) return 'text-warning';
  return 'text-error';
}
