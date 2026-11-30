import { useTranslation } from 'react-i18next';
import { Badge, Card } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { expiryTone } from '@/lib/maintenance';
import { Text, View } from '@/tw';
import type { Driver } from '@/types';

export function DriverLicenceCard({
  driver,
}: {
  driver: Pick<Driver, 'licenseNumber' | 'licenseExpiry'>;
}) {
  const { t } = useTranslation();
  const licenceTone = expiryTone(driver.licenseExpiry);
  if (!driver.licenseNumber && !driver.licenseExpiry) return null;
  return (
    <Card className="mt-2">
      <Text className="text-footnote text-surface-500 dark:text-surface-400">
        {t('driver.licence')}
      </Text>
      {driver.licenseNumber && (
        <Text className="text-body text-surface-900 dark:text-surface-100">
          {driver.licenseNumber}
        </Text>
      )}
      {driver.licenseExpiry && (
        <View className="mt-1 flex-row items-center justify-between gap-2">
          <Text className="text-footnote text-surface-500 dark:text-surface-400">
            {formatDate(driver.licenseExpiry)}
          </Text>
          {licenceTone && (
            <Badge
              variant={licenceTone}
              label={t(
                licenceTone === 'danger'
                  ? 'maintenance.documents.expired'
                  : 'maintenance.documents.expiring'
              )}
            />
          )}
        </View>
      )}
    </Card>
  );
}
