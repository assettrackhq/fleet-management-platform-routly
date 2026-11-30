import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { callPhone, emailAddress, textPhone } from '@/lib/contact';
import { View } from '@/tw';
import type { Driver } from '@/types';

/** The call, message and email buttons: a phone beats an email address when both exist. */
export function DriverContactRow({ driver }: { driver: Pick<Driver, 'phone' | 'email'> }) {
  const { t } = useTranslation();
  if (!driver.phone && !driver.email) return null;
  return (
    <View className="mb-4 flex-row gap-3">
      {driver.phone && (
        <>
          <Button
            title={t('driver.call')}
            className="flex-1"
            size="lg"
            icon="call"
            onPress={() => callPhone(driver.phone!)}
          />
          <Button
            title={t('driver.message')}
            variant="secondary"
            className="flex-1"
            size="lg"
            icon="chatbubble"
            onPress={() => textPhone(driver.phone!)}
          />
        </>
      )}
      {!driver.phone && driver.email && (
        <Button
          title={t('driver.emailAction')}
          className="flex-1"
          size="lg"
          icon="mail"
          onPress={() => emailAddress(driver.email!)}
        />
      )}
    </View>
  );
}
