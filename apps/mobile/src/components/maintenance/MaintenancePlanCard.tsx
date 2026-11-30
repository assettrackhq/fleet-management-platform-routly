import { useTranslation } from 'react-i18next';
import { Badge, Card } from '@/components/ui';
import { legLabel, planStatusTone } from '@/lib/maintenance';
import { Pressable, Text, View } from '@/tw';
import type { MaintenancePlan } from '@/types';

/**
 * One plan: what it is, how it stands, and which axis got it there.
 *
 * The bar is the `progress` the API already computes (0 at origin, past 1
 * when overdue), capped at full — a bar that overflows its track reads as a
 * rendering bug, not as urgency. The urgency is the badge.
 */

interface MaintenancePlanCardProps {
  plan: MaintenancePlan;
  showVehicle?: boolean;
  onComplete?: (plan: MaintenancePlan) => void;
  completing?: boolean;
}

export function MaintenancePlanCard({
  plan,
  showVehicle,
  onComplete,
  completing,
}: MaintenancePlanCardProps) {
  const { t } = useTranslation();
  const tone = planStatusTone(plan.status);
  const leading = plan.leading;
  const progress = leading ? Math.min(1, Math.max(0, leading.progress)) : 0;

  return (
    <Card className="mb-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
            {plan.name}
          </Text>
          {showVehicle && plan.vehicle && (
            <Text className="mt-0.5 text-footnote text-surface-500 dark:text-surface-400">
              {plan.vehicle.name} · {plan.vehicle.plateNumber}
            </Text>
          )}
        </View>
        <Badge
          variant={tone === 'success' ? 'success' : tone === 'warning' ? 'warning' : 'danger'}
          label={t(
            plan.status === 'OVERDUE'
              ? 'maintenance.overdue'
              : plan.status === 'DUE_SOON'
                ? 'maintenance.dueSoon'
                : 'maintenance.ok'
          )}
        />
      </View>

      <View className="mt-2">
        <Text className="text-subhead text-surface-500 dark:text-surface-400">
          {leading ? legLabel(leading) : t('maintenance.noReading')}
        </Text>
        {leading?.readingBehindOrigin && (
          <Text className="mt-0.5 text-footnote text-warning-600 dark:text-warning-400">
            {t('maintenance.checkCalibration')}
          </Text>
        )}
        <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800">
          <View
            className={
              tone === 'success'
                ? 'h-full rounded-full bg-success-600 dark:bg-success-400'
                : tone === 'warning'
                  ? 'h-full rounded-full bg-warning-600 dark:bg-warning-400'
                  : 'h-full rounded-full bg-danger-600 dark:bg-danger-400'
            }
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </View>
      </View>

      {onComplete && (
        <Pressable
          className="mt-3 min-h-[44px] items-center justify-center rounded-full bg-surface-100 active:bg-surface-200 dark:bg-surface-800 dark:active:bg-surface-750"
          onPress={() => onComplete(plan)}
          disabled={completing}
          accessibilityRole="button"
        >
          <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('maintenance.complete')}
          </Text>
        </Pressable>
      )}
    </Card>
  );
}
