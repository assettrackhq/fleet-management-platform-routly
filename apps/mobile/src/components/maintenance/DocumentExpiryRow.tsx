import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { expiryTone } from '@/lib/maintenance';
import { Text, View } from '@/tw';

/**
 * One document date: an insurance, an inspection, a licence.
 *
 * The badge appears only inside the watch bands — a date years out is a
 * footnote, not a status, and an absent date renders nothing at all. Shared
 * by the vehicle section and the driver screen so the two agree on the
 * bands (`lib/maintenance.expiryTone`).
 */
export function DocumentExpiryRow({ label, value }: { label: string; value?: string | null }) {
  const { t } = useTranslation();
  if (!value) return null;
  const tone = expiryTone(value);

  return (
    <View className="min-h-[56px] flex-row items-center justify-between gap-2 py-2">
      <View className="flex-1">
        <Text className="text-body text-surface-900 dark:text-surface-100">{label}</Text>
        <Text className="text-footnote text-surface-500 dark:text-surface-400">
          {formatDate(value)}
        </Text>
      </View>
      {tone && (
        <Badge
          variant={tone}
          label={t(
            tone === 'danger' ? 'maintenance.documents.expired' : 'maintenance.documents.expiring'
          )}
        />
      )}
    </View>
  );
}
