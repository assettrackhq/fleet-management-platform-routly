import { Clock, Fuel, Gauge, ParkingCircle, Route, Timer, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatStrip, type StripFigure } from '@/components/ui';
import type { VehicleTab } from '@/components/vehicle/tabs';
import { useFuelTimeseries, useTripsSummary } from '@/hooks';
import { formatDistance, formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { usePeriodTotals } from './periodTotals';

interface FiguresBlockProps {
  vehicleId: string;
  /** The page's period, as the API takes it. */
  range: { from: string; to: string };
  towed: boolean;
  hasFuel: boolean;
  /** Only the tabs this vehicle has; a figure links to its tab when it is one of them. */
  tabs: readonly VehicleTab[];
  onOpen: (tab: VehicleTab) => void;
}

/**
 * The period in one strip: how far, how long moving, how long idling (parked,
 * for a trailer), how many trips, how much fuel, how many violations. Each
 * figure opens the tab that explains it.
 */
export function FiguresBlock({
  vehicleId,
  range,
  towed,
  hasFuel,
  tabs,
  onOpen,
}: FiguresBlockProps) {
  const { t } = useTranslation();
  const trips = useTripsSummary({ ...range, vehicleId });
  const intervals = usePeriodTotals(vehicleId, range);
  const fuel = useFuelTimeseries({ ...range, vehicleId, bucket: 'day' }, hasFuel);

  const byType = intervals.totals;
  const seconds = (type: string) => byType.get(type)?.seconds ?? 0;
  const fuelRows = fuel.data?.rows ?? [];
  const litres = fuelRows.reduce((sum, row) => sum + row.fuelConsumed, 0);
  // The rate over the fuel module's own distance, not the logbook's: the two
  // are measured apart, and mixing them gives a rate neither source would.
  const fuelKm = fuelRows.reduce((sum, row) => sum + row.distance, 0);
  const distance = trips.data?.totalDistance ?? 0;
  const link = (tab: VehicleTab) => (tabs.includes(tab) ? () => onOpen(tab) : undefined);

  const figures: StripFigure[] = [
    {
      key: 'distance',
      icon: Route,
      label: t('vehiclePage.figures.distance'),
      value: formatDistance(distance),
      onSelect: link('trips'),
    },
    {
      key: 'moving',
      icon: Timer,
      label: t('vehiclePage.figures.moving'),
      value: formatDuration(seconds('trip')),
      onSelect: link('trips'),
    },
    towed
      ? {
          key: 'parking',
          icon: ParkingCircle,
          label: t('vehiclePage.figures.parking'),
          value: formatDuration(seconds('parking')),
        }
      : {
          key: 'idle',
          icon: Clock,
          label: t('vehiclePage.figures.idle'),
          value: formatDuration(seconds('idle')),
          iconClassName: seconds('idle') > 3600 ? 'text-warning' : undefined,
        },
    {
      key: 'trips',
      icon: Gauge,
      label: t('vehiclePage.figures.trips'),
      value: formatNumber(trips.data?.totalTrips ?? 0),
      onSelect: link('trips'),
    },
  ];
  if (hasFuel) {
    figures.push({
      key: 'fuel',
      icon: Fuel,
      label: t('vehiclePage.figures.fuel'),
      value: `${formatNumber(litres, { maximumFractionDigits: 0 })} ${t('format.units.l')}`,
      detail:
        fuelKm > 0 && litres > 0
          ? `${formatNumber((litres / fuelKm) * 100, { maximumFractionDigits: 1 })} ${t('format.units.lPer100km')}`
          : undefined,
      onSelect: link('fuel'),
    });
  }
  if (!towed) {
    const violations = byType.get('speeding')?.count ?? 0;
    figures.push({
      key: 'violations',
      icon: TriangleAlert,
      label: t('vehiclePage.figures.violations'),
      value: formatNumber(violations),
      iconClassName: violations > 0 ? 'text-error' : undefined,
      onSelect: link('driving'),
    });
  }

  return <StatStrip figures={figures} isLoading={trips.isLoading || intervals.isLoading} dense />;
}
