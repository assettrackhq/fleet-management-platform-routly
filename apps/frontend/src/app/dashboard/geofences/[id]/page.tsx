import { useParams } from '@tanstack/react-router';
import { Car, Clock, MapPin, Repeat } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INITIAL_VIEW, JournalTable, type JournalViewState } from '@/app/dashboard/events/journal';
import { RelatedChip } from '@/components/records';
import { EntityCard, type StatTileProps } from '@/components/ui';
import { useActivitiesSummary, useFleetLive, useGeofence } from '@/hooks';
import { formatDuration } from '@/lib/formatters';

/** A visit is a `geofence-visit` activity; the journal lists them like anything else. */
const VISIT_TYPES = ['geofence-visit'];

/** A week is what a depot's traffic looks like; a day is too short to read. */
const WINDOW_DAYS = 7;

/**
 * A geofence as a card: who is inside it now, and who has been.
 *
 * "Inside now" comes from the live fleet snapshot rather than a query of its
 * own — that snapshot already resolves each vehicle's position to a place, so
 * asking again would be a second answer to a question already answered, free to
 * disagree with the map.
 */
export default function GeofenceCardPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false });
  const geofenceId = id as string;

  const { data: geofence, isLoading, error } = useGeofence(geofenceId);
  const { data: live } = useFleetLive();

  const range = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const visitScope = { geofenceId, types: VISIT_TYPES, from: range.from, to: range.to };
  const { data: summary } = useActivitiesSummary(visitScope, { enabled: Boolean(geofenceId) });
  const [journal, setJournal] = useState<JournalViewState>(INITIAL_VIEW);

  const inside = (live?.vehicles ?? []).filter(
    (vehicle) => vehicle.place?.geofenceId === geofenceId
  );

  // Over every visit in the window, not one page of the table: the summary
  // answers the same filter the table pages through.
  const visits = summary?.data.find((row) => row.type === 'geofence-visit');
  const closed = visits ? visits.count - visits.open : 0;
  const averageSeconds = visits && closed > 0 ? Math.round(visits.totalSeconds / closed) : 0;

  const stats: StatTileProps[] = [
    { icon: Car, label: t('geofenceCard.insideNow'), value: inside.length },
    { icon: Repeat, label: t('geofenceCard.visits'), value: visits?.count ?? 0 },
    {
      icon: Clock,
      label: t('geofenceCard.averageStay'),
      value: averageSeconds > 0 ? formatDuration(averageSeconds) : '—',
    },
    {
      icon: MapPin,
      label: t('geofenceCard.category'),
      value: geofence
        ? t(`geofences.categories.${geofence.category}` as 'geofences.categories.DEPOT')
        : '—',
    },
  ];

  return (
    <EntityCard
      title={geofence?.name ?? t('geofenceCard.notFound')}
      icon={MapPin}
      description={geofence?.description ?? undefined}
      backTo="/dashboard/geofences"
      backLabel={t('geofenceCard.backToGeofences')}
      stats={geofence ? stats : []}
      // Four figures go four to a row or two: from 42rem the clamp floors at a quarter,
      // below it the huge middle term caps at a half, so none is ever left alone.
      statsClassName="[--band-min:clamp(calc(25%-0.5625rem),calc((42rem-100%)*999),calc(50%-0.375rem))]"
      isLoading={isLoading}
      error={error}
      errorTitle={t('geofenceCard.notFound')}
      isMissing={!isLoading && !error && !geofence}
      missingLabel={t('geofenceCard.notFound')}
      fallbackTo="/dashboard/geofences"
      fallbackLabel={t('geofenceCard.backToGeofences')}
    >
      {geofence ? (
        <>
          <section className="space-y-2">
            <h2 className="text-sm font-medium text-foreground">{t('geofenceCard.insideNow')}</h2>
            {inside.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('geofenceCard.nobodyInside')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {inside.map((vehicle) => (
                  <RelatedChip
                    key={vehicle.id}
                    type="vehicle"
                    id={vehicle.id}
                    label={vehicle.name}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-medium text-foreground">
              {t('geofenceCard.visitHistory', { days: WINDOW_DAYS })}
            </h2>
            <JournalTable
              scope={visitScope}
              state={journal}
              onStateChange={setJournal}
              hiddenFilters={['type', 'group', 'period']}
            />
          </section>
        </>
      ) : null}
    </EntityCard>
  );
}
