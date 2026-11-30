import { Loader2, Save, ShieldAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, Input, Label, Spinner } from '@/components/ui';
import { useStatusSettings, useUpdateStatusSettings } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { useRole } from '@/hooks/useRole';

const MIN_THRESHOLD = 1;
const MAX_THRESHOLD = 1440;

export function StatusSettings() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { isAdmin } = useRole();

  const { data, isLoading } = useStatusSettings(isAdmin);
  const updateSettings = useUpdateStatusSettings();
  const [value, setValue] = useState<number | ''>('');

  useResetOnChange([data?.offlineThresholdMinutes], () => {
    if (data?.offlineThresholdMinutes !== undefined) {
      setValue(data.offlineThresholdMinutes);
    }
  });

  if (!isAdmin) {
    return null;
  }

  if (isLoading || !data) {
    return (
      <Card className="px-6 py-10 flex items-center justify-center gap-0">
        <Spinner />
      </Card>
    );
  }

  const handleSave = async () => {
    const numericValue = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(numericValue)) {
      toast.error(t('settings.status.invalid'));
      return;
    }
    if (numericValue < MIN_THRESHOLD || numericValue > MAX_THRESHOLD) {
      toast.error(t('settings.status.outOfRange', { min: MIN_THRESHOLD, max: MAX_THRESHOLD }));
      return;
    }
    try {
      await updateSettings.mutateAsync({ offlineThresholdMinutes: numericValue });
      toast.success(t('settings.status.updated'));
    } catch {
      toast.error(t('settings.status.failed'));
    }
  };

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">{t('settings.status.title')}</h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{t('settings.status.description')}</p>
      </div>

      <div className="px-6 py-4 flex flex-col gap-3">
        <Label htmlFor={`${fieldId}-threshold`}>{t('settings.status.threshold')}</Label>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <Input
            id={`${fieldId}-threshold`}
            className="w-full sm:w-48"
            type="number"
            min={MIN_THRESHOLD}
            max={MAX_THRESHOLD}
            value={value}
            onChange={(event) => {
              const next = event.target.value;
              setValue(next === '' ? '' : Number(next));
            }}
          />
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            onClick={handleSave}
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {t('settings.common.save')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('settings.status.default', { minutes: data.defaultOfflineThresholdMinutes })}
        </p>
      </div>
    </Card>
  );
}
