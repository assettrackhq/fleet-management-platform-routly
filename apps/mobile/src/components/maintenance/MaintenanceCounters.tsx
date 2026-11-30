import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui';
import { Text, View } from '@/tw';

/** The fleet's plans by standing, as four figures across one card. */

interface MaintenanceCountersProps {
  counters: { total: number; ok: number; dueSoon: number; overdue: number };
}

export function MaintenanceCounters({ counters }: MaintenanceCountersProps) {
  const { t } = useTranslation();
  const cells = [
    { label: t('maintenance.title'), value: counters.total },
    { label: t('maintenance.ok'), value: counters.ok },
    { label: t('maintenance.dueSoon'), value: counters.dueSoon },
    { label: t('maintenance.overdue'), value: counters.overdue },
  ];
  return (
    <Card className="mb-4 flex-row">
      {cells.map((cell) => (
        <View key={cell.label} className="flex-1 items-center">
          <Text className="text-headline font-semibold tabular-nums text-surface-900 dark:text-surface-100">
            {cell.value}
          </Text>
          <Text className="mt-0.5 text-caption text-surface-500 dark:text-surface-400">
            {cell.label}
          </Text>
        </View>
      ))}
    </Card>
  );
}
