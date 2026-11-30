import { Fuel, Loader2, RotateCcw, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FuelModuleFields } from '@/components/fuel-module/FuelModuleFields';
import { Button, Card, Spinner } from '@/components/ui';
import { useFuelProfile } from '@/hooks';
import type { FuelProfile } from '@/lib/api';
import { useProfileForm } from './useProfileForm';

/**
 * The fleet's fuel module (#114): what every unit detects fills and drains
 * with, and how its consumption is counted, until a unit changes it in its
 * own properties. Shipped defaults are the thresholds detection ran on before
 * the module existed.
 */
export function FuelModuleSettings({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation();
  const { data, isLoading } = useFuelProfile();
  const form = useProfileForm<FuelProfile>({
    kind: 'fuel',
    effective: data?.effective,
    defaults: data?.defaults,
  });

  if (isLoading || !data || !form.draft) {
    return (
      <Card className="flex items-center justify-center gap-0 px-6 py-10">
        <Spinner />
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <Fuel className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">{t('fuelModule.title')}</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{t('fuelModule.settingsDescription')}</p>
      </div>

      <div className="@container px-6 py-4">
        <FuelModuleFields
          value={form.draft}
          inherited={data.defaults}
          onChange={form.setField}
          disabled={!canEdit}
        />
      </div>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border px-6 py-4">
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            onClick={form.save}
            disabled={!form.isDirty || form.isSaving}
          >
            {form.isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t('analysisSettings.common.save')}
          </Button>
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            variant="outline"
            onClick={form.resetToDefaults}
            disabled={form.changedCount === 0 && !form.isDirty}
          >
            <RotateCcw className="h-4 w-4" />
            {t('analysisSettings.common.restoreDefaults')}
          </Button>
          <p className="text-xs text-muted-foreground">
            {form.changedCount === 0
              ? t('analysisSettings.common.matchesDefaults')
              : t('analysisSettings.common.differsFromDefaults', { count: form.changedCount })}
          </p>
        </div>
      ) : null}
    </Card>
  );
}
