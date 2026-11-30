import { POLL_INTERVALS, STALE_TIMES } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { POLL, STALE } from './polling';

/**
 * The same fleet, one polling table.
 *
 * The web app's intervals live in its hooks (`useAllVehicles` and
 * `useVehicles` at 60s list / 30s detail, `useEvents` at 60s,
 * `useNotifications` at 60s list / 30s unread), so they cannot be imported —
 * apps never reach into each other — and the phone read its own literals
 * instead. It had drifted faster on every one of them, which is the side that
 * costs battery and a data plan. The values live in `@routly/shared` now and
 * this file fails if the app ever stops reading them.
 */

describe('polling intervals', () => {
  it('reads the shared table, not its own literals', () => {
    expect(POLL).toBe(POLL_INTERVALS);
    expect(STALE).toBe(STALE_TIMES);
  });

  it('matches the web app: the fleet every minute, a watched vehicle every 30 seconds', () => {
    expect(POLL.fleet).toBe(60_000);
    expect(POLL.vehicle).toBe(30_000);
    expect(POLL.notifications).toBe(60_000);
    expect(POLL.unreadCount).toBe(30_000);
    expect(POLL.events).toBe(60_000);
  });

  it('holds stale data until the next poll rather than refetching on mount', () => {
    expect(STALE.fleet).toBe(30_000);
    expect(STALE.vehicle).toBe(30_000);
    expect(STALE.notifications).toBe(30_000);
    expect(STALE.roster).toBe(5 * 60_000);
    expect(STALE.analytics).toBe(60_000);
    expect(STALE.configuration).toBe(10 * 60_000);
  });
});
