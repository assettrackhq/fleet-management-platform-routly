import type Ionicons from '@expo/vector-icons/Ionicons';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEcoDrivers, useEcoVehicles, useFuelOverview } from '@/hooks';

/**
 * What is actually worth looking at.
 *
 * Answering "how is the fleet" with three totals leaves the reader to work out
 * which of the twenty-eight assets the totals are about. That is the wrong
 * half of the job: nobody opens this to learn that the fleet
 * burnt sixteen thousand litres, they open it to find out whether anything
 * needs them today.
 *
 * So the same three queries are read for exceptions rather than for sums.
 * Nothing here is a new endpoint — it is the rows that were already being
 * fetched, ranked by how much they cost.
 *
 * Ordered by severity and capped, because a list of everything slightly off is
 * a list nobody reads. If it is empty that is the answer, and it is worth
 * saying so.
 */

type AttentionTone = 'critical' | 'warning';

export interface AttentionItem {
  id: string;
  tone: AttentionTone;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  href?: Href;
}

/** A score below this is a conversation; below the first, a problem. */
const SCORE_BAD = 60;
const SCORE_POOR = 70;

/** How far above the fleet's own consumption counts as thirsty. */
const THIRSTY = 1.25;

const MAX_ITEMS = 4;

export function useAttention(range: { from: string; to: string }, enabled = true) {
  const { t } = useTranslation();

  // The same queries the screens around this one run; React Query serves all
  // of them from one request each.
  const fuel = useFuelOverview({ ...range, groupBy: 'vehicle' }, enabled);
  const drivers = useEcoDrivers(range);
  const vehicles = useEcoVehicles(range);

  const items = useMemo<AttentionItem[]>(() => {
    const found: AttentionItem[] = [];

    for (const row of fuel.data?.rows ?? []) {
      const drains = row.drainCount + row.suddenDrainCount;
      if (drains === 0) continue;
      found.push({
        id: `drain-${row.groupKey}`,
        tone: 'critical',
        icon: 'water-outline',
        title: row.groupLabel,
        detail: t('insights.drainsDetected', { count: drains }),
        href: row.vehicleId ? (`/live/vehicle/${row.vehicleId}` as Href) : undefined,
      });
    }

    const worstDriver = [...(drivers.data?.drivers ?? [])]
      .filter((entry) => entry.avgEcoScore !== null)
      .sort((a, b) => a.avgEcoScore! - b.avgEcoScore!)[0];

    if (worstDriver && worstDriver.avgEcoScore! < SCORE_POOR) {
      found.push({
        id: `driver-${worstDriver.driverId ?? 'unassigned'}`,
        tone: worstDriver.avgEcoScore! < SCORE_BAD ? 'critical' : 'warning',
        icon: 'speedometer-outline',
        title: worstDriver.driverName ?? t('driver.unassigned'),
        detail: t('insights.scoredOver', {
          score: Math.round(worstDriver.avgEcoScore!),
          count: worstDriver.tripCount,
        }),
        href: worstDriver.driverId ? (`/live/driver/${worstDriver.driverId}` as Href) : undefined,
      });
    }

    const fleetRate = fuel.data?.totals?.lPer100Km;
    const thirstiest = [...(fuel.data?.rows ?? [])]
      .filter((row) => row.lPer100Km !== null)
      .sort((a, b) => b.lPer100Km! - a.lPer100Km!)[0];

    if (fleetRate && thirstiest && thirstiest.lPer100Km! > fleetRate * THIRSTY) {
      found.push({
        id: `thirsty-${thirstiest.groupKey}`,
        tone: 'warning',
        icon: 'trending-up-outline',
        title: thirstiest.groupLabel,
        detail: t('insights.aboveFleetRate', {
          rate: thirstiest.lPer100Km!.toFixed(1),
          percent: Math.round((thirstiest.lPer100Km! / fleetRate - 1) * 100),
        }),
        href: thirstiest.vehicleId ? (`/live/vehicle/${thirstiest.vehicleId}` as Href) : undefined,
      });
    }

    const worstVehicle = [...(vehicles.data?.vehicles ?? [])]
      .filter((entry) => entry.avgEcoScore !== null)
      .sort((a, b) => a.avgEcoScore! - b.avgEcoScore!)[0];

    if (worstVehicle && worstVehicle.avgEcoScore! < SCORE_BAD) {
      found.push({
        id: `vehicle-${worstVehicle.vehicleId}`,
        tone: 'warning',
        icon: 'car-outline',
        title: worstVehicle.vehicleName ?? worstVehicle.plateNumber ?? t('vehicle.unnamed'),
        detail: t('insights.scoredOver', {
          score: Math.round(worstVehicle.avgEcoScore!),
          count: worstVehicle.tripCount,
        }),
        href: `/live/vehicle/${worstVehicle.vehicleId}` as Href,
      });
    }

    return found
      .sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'critical' ? -1 : 1))
      .slice(0, MAX_ITEMS);
  }, [fuel.data, drivers.data, vehicles.data, t]);

  return {
    items,
    isLoading: fuel.isLoading || drivers.isLoading || vehicles.isLoading,
  };
}
