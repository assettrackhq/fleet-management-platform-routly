import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui';
import { BlockCard } from '@/components/vehicle/overview/BlockCard';
import { type DayRange, daysIn } from '@/components/vehicle/period';
import { useActivities, useTrips } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import { formatDateTime } from '@/lib/locale';
import { DayList } from './DayList';
import { DayStrip } from './DayStrip';
import { buildDaySegments, dayBounds } from './segments';

interface DayBlockProps {
  vehicleId: string;
  range: DayRange;
}

const DAY_LABEL: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };

/**
 * "Day timeline": one day as a strip and a list. A period longer than a day gets
 * a day picker, starting on its last day — the one most likely asked about.
 */
export function DayBlock({ vehicleId, range }: DayBlockProps) {
  const { t } = useTranslation();
  const now = useNow();
  const days = useMemo(() => daysIn(range), [range]);
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : days[0];

  const bounds = useMemo(() => dayBounds(day), [day]);
  const dayWindow = useMemo(
    () => ({ from: new Date(bounds.start).toISOString(), to: new Date(bounds.end).toISOString() }),
    [bounds]
  );
  const activities = useActivities({ vehicleId, ...dayWindow, limit: 500 });
  const trips = useTrips({ vehicleId, ...dayWindow, limit: 100 });

  const rows = useMemo(() => activities.data?.data ?? [], [activities.data]);
  const segments = useMemo(() => buildDaySegments(rows, day, now), [rows, day, now]);

  const picker =
    days.length > 1 ? (
      <Select value={day} onValueChange={setPicked}>
        <SelectTrigger className="h-8 w-40" aria-label={t('vehiclePage.day.pick')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {days.map((option) => (
            <SelectItem key={option} value={option}>
              {formatDateTime(new Date(`${option}T00:00:00`), DAY_LABEL)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null;

  return (
    <BlockCard
      title={t('vehiclePage.day.title')}
      aside={picker}
      lead={<DayStrip segments={segments} bounds={bounds} />}
      flush
    >
      {activities.isLoading ? (
        <p className="px-3 py-4 text-sm text-muted-foreground">{t('common.loading')}</p>
      ) : (
        <DayList activities={rows} trips={trips.data?.data ?? []} now={now} />
      )}
    </BlockCard>
  );
}
