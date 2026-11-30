import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GeofenceEventRow } from '@/components/geofences/GeofenceEventRow';
import { FleetMap } from '@/components/map/FleetMap';
import { Card, CardSkeletonList, ScreenHeader, StatRow, StatTile } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { useGeofence, useGeofenceEvents, useGeofenceVisits } from '@/hooks';
import { formatDuration } from '@/lib/format';
import { SafeArea, ScrollView, Text, View } from '@/tw';
import { GEOFENCE_CATEGORY_LABELS } from '@/types';

/**
 * One zone.
 *
 * Drawing and editing a zone stays in the web app — a polygon traced with a
 * fingertip is a zone that is wrong by fifty metres. What the phone answers is
 * the other half: which zone is this, who has been through it, and did anyone
 * speed inside it.
 */
export default function ZoneDetailScreen() {
  const content = usePageContent('flush');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();

  const { data: zone, isLoading } = useGeofence(id!);
  const events = useGeofenceEvents(id!);
  const visits = useGeofenceVisits(id!);

  const region = useMemo(() => {
    if (!zone) return undefined;
    if (zone.centerLat !== null && zone.centerLon !== null) {
      // A wider radius needs a wider view; roughly one zoom level per doubling.
      const zoom = zone.radius ? Math.max(11, 16 - Math.log2(zone.radius / 200)) : 14;
      return { latitude: zone.centerLat, longitude: zone.centerLon, zoom };
    }
    const first = zone.geometry?.coordinates?.[0]?.[0];
    return first ? { latitude: first[1], longitude: first[0], zoom: 13 } : undefined;
  }, [zone]);

  const recentVisits = useMemo(() => visits.data?.visits ?? [], [visits.data]);
  // Completed stays only: a vehicle still inside has no duration yet.
  const averageStay = useMemo(() => {
    const durations = recentVisits.flatMap((visit) =>
      visit.durationMinutes === null ? [] : [visit.durationMinutes]
    );
    if (durations.length === 0) return null;
    return Math.round(durations.reduce((sum, minutes) => sum + minutes, 0) / durations.length);
  }, [recentVisits]);

  if (isLoading || !zone) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('zone.title')} onBack={() => router.back()} />
        <View className="px-4">
          <CardSkeletonList count={3} lines={2} />
        </View>
      </SafeArea>
    );
  }

  const zoneEvents = events.data?.data ?? [];

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={zone.name}
        subtitle={GEOFENCE_CATEGORY_LABELS[zone.category]}
        onBack={() => router.back()}
      />

      <ScrollView className="flex-1" contentContainerStyle={content}>
        {region && (
          <View className="mx-4 mb-4 h-56 overflow-hidden rounded-card">
            <FleetMap isStatic vehicles={[]} geofences={[zone]} initialRegion={region} />
          </View>
        )}

        <View className="px-4">
          <Card className="mb-4">
            <StatRow>
              <StatTile
                icon="resize-outline"
                label={zone.type === 'CIRCLE' ? t('zone.radius') : t('zone.shape')}
                value={zone.radius ? `${zone.radius} m` : t('zone.polygon')}
              />
              <StatTile
                icon="speedometer-outline"
                label={t('zone.speedLimit')}
                value={zone.speedLimit ? `${zone.speedLimit} km/h` : t('common.none')}
              />
              <StatTile
                icon="swap-horizontal-outline"
                label={t('zone.visits')}
                value={String(recentVisits.length)}
              />
              <StatTile
                icon="time-outline"
                label={t('zone.averageStay')}
                value={
                  averageStay !== null ? formatDuration(averageStay * 60) : t('common.notAvailable')
                }
              />
            </StatRow>
          </Card>

          {(zone.alertOnEnter || zone.alertOnExit) && (
            <Card className="mb-4">
              <Text className="text-footnote text-surface-500 dark:text-surface-400">
                {t('zone.alertsOn')}
              </Text>
              <Text className="text-body text-surface-900 dark:text-surface-100">
                {[zone.alertOnEnter && t('zone.entry'), zone.alertOnExit && t('zone.exit')]
                  .filter(Boolean)
                  .join(' and ')}
              </Text>
            </Card>
          )}

          <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('zone.recentActivity')}
          </Text>

          <Card className="overflow-hidden p-0">
            {zoneEvents.length === 0 ? (
              <View className="items-center py-8">
                <Text className="text-callout text-surface-500 dark:text-surface-400">
                  {t('zone.nothingCrossed')}
                </Text>
              </View>
            ) : (
              zoneEvents.map((event, index) => (
                <GeofenceEventRow
                  key={event.id}
                  event={event}
                  isLast={index === zoneEvents.length - 1}
                />
              ))
            )}
          </Card>
        </View>
      </ScrollView>
    </SafeArea>
  );
}
