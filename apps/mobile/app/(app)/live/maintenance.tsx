import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MaintenanceCostCard,
  MaintenanceCounters,
  MaintenancePlanCard,
  MaintenanceRecordCard,
} from '@/components/maintenance';
import {
  Button,
  Card,
  CardSkeletonList,
  didLoadFail,
  LoadFailed,
  ScreenHeader,
} from '@/components/ui';
import { usePageContent } from '@/design/layout';
import {
  useCompletePlan,
  useMaintenanceRecords,
  useMaintenanceSummary,
  useVehiclePlans,
} from '@/hooks';
import { RefreshControl, SafeArea, ScrollView, Text, View } from '@/tw';
import type { MaintenancePlan, MaintenanceRecord } from '@/types';

/**
 * Maintenance beyond one vehicle: the counters, the plans needing attention
 * worst first, and the latest journal rows.
 *
 * With a `vehicleId` this is that vehicle's full flow — its plans, its recent
 * work, the way to log more. Without one it is the fleet's `/summary`. One
 * screen rather than two: the rows, the cards and the form behind them are
 * the same either way, and the vehicle screen links here with its id.
 */

export default function MaintenanceScreen() {
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  const [completeError, setCompleteError] = useState<string | null>(null);

  const summaryQuery = useMaintenanceSummary(undefined, !vehicleId);
  const plansQuery = useVehiclePlans(vehicleId ? { vehicleId } : undefined, !!vehicleId);
  const recordsQuery = useMaintenanceRecords(
    vehicleId ? { vehicleId, limit: 20 } : { limit: 20 },
    true
  );
  const { mutate: complete, isPending: isCompleting } = useCompletePlan();

  const isLoading = summaryQuery.isLoading || plansQuery.isLoading || recordsQuery.isLoading;
  // Fleet-wide, the journal rows fall back to /records when /summary fails.
  const attentionFailed = vehicleId ? didLoadFail(plansQuery) : didLoadFail(summaryQuery);
  const recentFailed = vehicleId
    ? didLoadFail(recordsQuery)
    : didLoadFail(summaryQuery) && didLoadFail(recordsQuery);

  // Only what this mode shows: refetch() ignores `enabled`, so asking for all
  // three would fetch the fleet summary on a vehicle's screen.
  const refetch = () => {
    if (vehicleId) void plansQuery.refetch();
    else void summaryQuery.refetch();
    void recordsQuery.refetch();
  };

  const handleEdit = (record: MaintenanceRecord) => {
    router.push({
      pathname: '/live/log-work',
      params: {
        vehicleId: record.vehicleId,
        recordId: record.id,
        name: record.name,
        notes: record.notes ?? '',
        cost: record.cost ?? '',
        currency: record.currency,
        vendor: record.vendor ?? '',
        location: record.location ?? '',
        performedAt: record.performedAt,
        planId: record.planId ?? '',
        odometerKm: record.odometerKm != null ? String(record.odometerKm) : '',
        engineHours: record.engineHours != null ? String(record.engineHours) : '',
      },
    });
  };

  const handleComplete = (plan: MaintenancePlan) => {
    setCompleteError(null);
    complete(
      { id: plan.id, body: { performedAt: new Date().toISOString() } },
      { onError: () => setCompleteError(t('maintenance.form.failed')) }
    );
  };

  const logWorkHref = vehicleId
    ? { pathname: '/live/log-work' as const, params: { vehicleId } }
    : null;

  const attention = vehicleId
    ? (plansQuery.data?.data ?? [])
    : (summaryQuery.data?.attention ?? []);
  const recent = vehicleId
    ? (recordsQuery.data?.data ?? [])
    : (summaryQuery.data?.recent ?? recordsQuery.data?.data ?? []);

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('maintenance.title')} onBack={() => router.back()} />
      {isLoading ? (
        <View className="px-4">
          <CardSkeletonList count={4} lines={3} />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={content}
          refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} />}
        >
          {!vehicleId && summaryQuery.data && (
            <MaintenanceCounters counters={summaryQuery.data.counters} />
          )}

          {!vehicleId && <MaintenanceCostCard />}

          <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('maintenance.needsAttention')}
          </Text>
          {attentionFailed ? (
            <LoadFailed message={t('maintenance.loadFailed')} onRetry={refetch} />
          ) : attention.length === 0 ? (
            <Card className="mb-4">
              <Text className="text-subhead text-surface-500 dark:text-surface-400">
                {t('maintenance.nothingNeedsAttention')}
              </Text>
            </Card>
          ) : (
            attention.map((plan) => (
              <MaintenancePlanCard
                key={plan.id}
                plan={plan}
                showVehicle={!vehicleId}
                onComplete={handleComplete}
                completing={isCompleting}
              />
            ))
          )}
          {!!completeError && (
            <Text className="mb-3 text-footnote text-danger-600 dark:text-danger-400">
              {completeError}
            </Text>
          )}

          <Text className="mb-3 mt-1 text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('maintenance.recentWork')}
          </Text>
          {recentFailed ? (
            <LoadFailed message={t('maintenance.loadFailed')} onRetry={refetch} />
          ) : recent.length === 0 ? (
            <Card className="mb-4">
              <Text className="text-subhead text-surface-500 dark:text-surface-400">
                {t('maintenance.noRecords')}
              </Text>
            </Card>
          ) : (
            recent.map((record) => (
              <MaintenanceRecordCard key={record.id} record={record} onEdit={handleEdit} />
            ))
          )}

          {logWorkHref && (
            <Button variant="primary" onPress={() => router.push(logWorkHref)}>
              {t('maintenance.logWork')}
            </Button>
          )}
        </ScrollView>
      )}
    </SafeArea>
  );
}
