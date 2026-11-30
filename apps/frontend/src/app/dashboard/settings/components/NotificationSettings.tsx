import { Switch } from '@routly/ui';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, Spinner } from '@/components/ui';
import { useUpdateUserPreferences, useUserPreferences } from '@/hooks';

/** The order they are listed in; the words live in the locale files. */
const NOTIFICATION_TYPES = [
  'speeding',
  'harsh',
  'idle',
  'geofence',
  'trip',
  'maintenance',
  'fuel',
] as const;

export function NotificationSettings() {
  const { t } = useTranslation();
  const { data: prefs, isLoading } = useUserPreferences();
  const updatePrefs = useUpdateUserPreferences();

  if (isLoading || !prefs) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner />
      </div>
    );
  }

  const handleToggle = async (type: string, value: boolean) => {
    const fieldName = `notifyInApp${type.charAt(0).toUpperCase() + type.slice(1)}`;
    try {
      await updatePrefs.mutateAsync({ [fieldName]: value });
      toast.success(t('settings.notifications.updated'));
    } catch {
      toast.error(t('settings.notifications.failed'));
    }
  };

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <h3 className="text-base font-semibold text-foreground">
          {t('settings.notifications.title')}
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          {t('settings.notifications.description')}
        </p>
      </div>

      <div className="divide-y divide-border">
        {NOTIFICATION_TYPES.map((key) => (
          <div key={key} className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                {t(`settings.notifications.${key}`)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t(`settings.notifications.${key}Hint`)}
              </p>
            </div>
            <Switch
              checked={prefs.notifications.inApp[key]}
              onCheckedChange={(checked: boolean) => handleToggle(key, checked)}
              disabled={updatePrefs.isPending}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}
