import { useTranslation } from 'react-i18next';
import { useAlerts, useFuelEvents, useMaintenancePlans } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import { buildAttention } from './buildAttention';

interface AttentionScope {
  vehicleId: string;
  lastSeen: string | null | undefined;
  /** The page's period, as the API takes it. */
  range: { from: string; to: string };
  /** False for an asset with no tank sensor, which has no fuel to lose. */
  hasFuel: boolean;
}

/**
 * The strip's inputs: the maintenance plans and unread alerts the overview
 * shows anyway (React Query shares the requests), and one count of drains.
 */
export function useAttention({ vehicleId, lastSeen, range, hasFuel }: AttentionScope) {
  const { t } = useTranslation();
  const now = useNow();
  const plans = useMaintenancePlans({ vehicleId });
  const unread = useAlerts({ vehicleId, status: 'NEW', limit: 1 });
  const drains = useFuelEvents(
    { vehicleId, type: 'FUEL_DRAIN', from: range.from, to: range.to, limit: 1 },
    hasFuel
  );

  return buildAttention(
    {
      now,
      lastSeen,
      plans: plans.data ?? [],
      unreadAlerts: unread.data?.counts.NEW ?? 0,
      drains: hasFuel ? (drains.data?.pagination.total ?? 0) : null,
    },
    t
  );
}
