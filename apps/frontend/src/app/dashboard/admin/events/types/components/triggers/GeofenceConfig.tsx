import type { GeofenceTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, SELECT_CONTROL, SegmentedControl } from '@/components/ui';
import { useGeofences } from '@/hooks/useGeofences';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import { TriggerField, TriggerPreview } from './triggerFields';
import { optionalNumber, useTriggerConfig } from './useTriggerConfig';

const MODE_OPTIONS = [
  { value: 'inside', labelKey: 'admin.enterGeofence' },
  { value: 'outside', labelKey: 'admin.exitGeofence' },
] as const;

/** One geofence, entered or left: `{ geofenceId, mode, minDwell? }`. */
export function GeofenceConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const localise = useLocalisedOptions();
  const { data: geofences } = useGeofences({ limit: 200, isActive: true });
  const { config, updateConfig } = useTriggerConfig<GeofenceTriggerConfig>();

  const mode = config.mode ?? 'inside';
  const chosen = (geofences?.data ?? []).find((g) => g.id === config.geofenceId);
  const modeLabel = t(
    MODE_OPTIONS.find((o) => o.value === mode)?.labelKey ?? 'admin.enterGeofence'
  );

  return (
    <div className="space-y-4">
      <TriggerField id={`${fieldId}-geofence`} label={t('admin.geofence')} required>
        <select
          id={`${fieldId}-geofence`}
          aria-label={t('admin.geofence')}
          value={config.geofenceId ?? ''}
          onChange={(e) => updateConfig('geofenceId', e.target.value)}
          className={SELECT_CONTROL}
        >
          <option value="">{t('admin.selectGeofence')}</option>
          {(geofences?.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </TriggerField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TriggerField label={t('admin.triggerType')} required>
          <SegmentedControl
            aria-label={t('admin.triggerType')}
            options={localise(MODE_OPTIONS)}
            value={mode}
            onChange={(v) => updateConfig('mode', v)}
          />
        </TriggerField>

        <TriggerField id={`${fieldId}-min-dwell`} label={t('admin.minDwell')}>
          <Input
            id={`${fieldId}-min-dwell`}
            className="w-full"
            type="number"
            value={config.minDwell ?? ''}
            onChange={(e) => updateConfig('minDwell', optionalNumber(e.target.value, true))}
            min={0}
            placeholder="0"
          />
        </TriggerField>
      </div>

      <TriggerPreview label={t('admin.triggersLabel')}>
        {modeLabel}
        {chosen ? ` ${chosen.name}` : ` ${t('admin.notSet')}`}
      </TriggerPreview>
    </div>
  );
}
