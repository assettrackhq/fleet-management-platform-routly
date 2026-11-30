import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardSkeletonList } from '@/components/ui';
import { useMaintenanceRecords, useVehicle, useVehiclePlans } from '@/hooks';
import { Pressable, Text, View } from '@/tw';
import { DocumentExpiryRow } from './DocumentExpiryRow';
import { MaintenancePlanCard } from './MaintenancePlanCard';

/**
 * The maintenance section on a vehicle's screen: its plans with their
 * standing and nearest leg, the latest journal rows, and the way out to the
 * full flow. Three plans, three rows — the screen is a summary and the
 * attention screen behind the link is the list.
 */

interface VehicleMaintenanceSectionProps {
  vehicleId: string;
}

export function VehicleMaintenanceSection({ vehicleId }: VehicleMaintenanceSectionProps) {
  const { t } = useTranslation();
  const router = useRouter();

  const plansQuery = useVehiclePlans({ vehicleId });
  const recordsQuery = useMaintenanceRecords({ vehicleId, limit: 3 });
  // Shares the detail screen's cache entry: no second request, just the
  // document dates the plans and journal do not carry.
  const vehicleQuery = useVehicle(vehicleId);

  const plans = plansQuery.data?.data ?? [];
  const records = recordsQuery.data?.data ?? [];
  const isLoading = plansQuery.isLoading || recordsQuery.isLoading;
  const vehicle = vehicleQuery.data;
  const hasDocuments = Boolean(vehicle?.insuranceExpiry || vehicle?.inspectionExpiry);

  if (isLoading) {
    return (
      <Card className="mb-4">
        <CardSkeletonList count={2} lines={2} />
      </Card>
    );
  }

  // A vehicle with no plans, no history and no document dates gets one quiet
  // card, not an empty section header with nothing under it.
  if (plans.length === 0 && records.length === 0 && !hasDocuments) {
    return (
      <Card className="mb-4">
        <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
          {t('maintenance.title')}
        </Text>
        <Text className="mb-3 text-subhead text-surface-500 dark:text-surface-400">
          {t('maintenance.noPlans')}
        </Text>
        <Button
          variant="secondary"
          onPress={() => router.push({ pathname: '/live/log-work', params: { vehicleId } })}
        >
          {t('maintenance.logWork')}
        </Button>
      </Card>
    );
  }

  return (
    <View className="mb-4">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
          {t('maintenance.title')}
        </Text>
        <Pressable
          className="min-h-[44px] justify-center py-2 active:opacity-60"
          onPress={() => router.push({ pathname: '/live/maintenance', params: { vehicleId } })}
          accessibilityRole="button"
        >
          <Text className="text-subhead text-primary-600 dark:text-primary-400">
            {t('maintenance.viewAll')}
          </Text>
        </Pressable>
      </View>

      {hasDocuments && (
        <Card className="mb-3">
          <DocumentExpiryRow
            label={t('maintenance.documents.insurance')}
            value={vehicle?.insuranceExpiry}
          />
          <DocumentExpiryRow
            label={t('maintenance.documents.inspection')}
            value={vehicle?.inspectionExpiry}
          />
        </Card>
      )}

      {plans.slice(0, 3).map((plan) => (
        <MaintenancePlanCard key={plan.id} plan={plan} />
      ))}

      {records.length > 0 && (
        <Card className="mb-3">
          <Text className="mb-2 text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('maintenance.recentWork')}
          </Text>
          {records.map((record) => (
            <View
              key={record.id}
              className="min-h-[56px] flex-row items-center justify-between gap-2 border-t border-surface-200 py-2 first:border-t-0 dark:border-surface-750"
            >
              <View className="flex-1">
                <Text className="text-body text-surface-900 dark:text-surface-100">
                  {record.name}
                </Text>
                <Text className="text-footnote text-surface-500 dark:text-surface-400">
                  {new Date(record.performedAt).toLocaleDateString()}
                  {record.cost ? ` · ${record.cost} ${record.currency}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      <Button
        variant="secondary"
        onPress={() => router.push({ pathname: '/live/log-work', params: { vehicleId } })}
      >
        {t('maintenance.logWork')}
      </Button>
    </View>
  );
}
