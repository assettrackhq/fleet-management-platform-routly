import { http } from 'msw';
import { json, qp } from '../support';
import { plans, records } from './data';
import { presentRecord } from './journal';
import { present, RANK } from './standing';

const clamp = (value: string | null, fallback: number) =>
  Math.min(50, Math.max(1, Number(value) || fallback));

/** The overview in one call: counters, the worst standings, the latest rows. */
export const summaryHandlers = [
  http.get('*/v1/maintenance/summary', ({ request }) => {
    const attentionLimit = clamp(qp(request, 'attentionLimit'), 8);
    const recentLimit = clamp(qp(request, 'recentLimit'), 10);
    const presented = plans
      .filter((plan) => plan.isEnabled)
      .map(present)
      .sort((a, b) => RANK[b.status] - RANK[a.status]);
    const counters = { total: 0, ok: 0, dueSoon: 0, overdue: 0 };
    for (const row of presented) {
      counters.total += 1;
      if (row.status === 'OK') counters.ok += 1;
      else if (row.status === 'DUE_SOON') counters.dueSoon += 1;
      else counters.overdue += 1;
    }
    return json({
      counters,
      attention: presented.filter((row) => row.status !== 'OK').slice(0, attentionLimit),
      recent: [...records]
        .sort((a, b) => b.performedAt.localeCompare(a.performedAt))
        .slice(0, recentLimit)
        .map(presentRecord),
    });
  }),
];
