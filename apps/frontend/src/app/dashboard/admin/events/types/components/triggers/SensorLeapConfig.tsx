import type { SensorLeapTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, SegmentedControl } from '@/components/ui';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import { TriggerField, TriggerPreview } from './triggerFields';
import { optionalNumber, useTriggerConfig } from './useTriggerConfig';

const DIRECTION_OPTIONS = [
  { value: 'increase', labelKey: 'admin.increase' },
  { value: 'decrease', labelKey: 'admin.decrease' },
  { value: 'both', labelKey: 'admin.anyDirection' },
] as const;

export function SensorLeapConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const localise = useLocalisedOptions();
  const { config, updateConfig } = useTriggerConfig<SensorLeapTriggerConfig>();
  const direction = t(
    DIRECTION_OPTIONS.find((o) => o.value === config.direction)?.labelKey ?? 'admin.anyDirection'
  );

  return (
    <div className="space-y-4">
      <TriggerField id={`${fieldId}-sensor`} label={t('admin.sensorName')} required>
        <Input
          id={`${fieldId}-sensor`}
          className="w-full"
          type="text"
          value={config.sensor ?? ''}
          onChange={(e) => updateConfig('sensor', e.target.value)}
          placeholder={t('admin.egFuelLevel')}
        />
      </TriggerField>

      <TriggerField label={t('admin.changeDirection')}>
        <SegmentedControl
          aria-label={t('admin.changeDirection')}
          options={localise(DIRECTION_OPTIONS)}
          value={config.direction}
          onChange={(v) => updateConfig('direction', v)}
        />
      </TriggerField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TriggerField id={`${fieldId}-min-change`} label={t('admin.minChange')} required>
          <Input
            id={`${fieldId}-min-change`}
            className="w-full"
            type="number"
            value={config.minChange ?? 0}
            onChange={(e) => updateConfig('minChange', parseFloat(e.target.value))}
            min={0}
          />
        </TriggerField>

        <TriggerField id={`${fieldId}-max-interval`} label={t('admin.maxInterval')}>
          <Input
            id={`${fieldId}-max-interval`}
            className="w-full"
            type="number"
            value={config.maxInterval ?? ''}
            onChange={(e) => updateConfig('maxInterval', optionalNumber(e.target.value, true))}
            min={1}
            placeholder={t('admin.noLimit')}
          />
        </TriggerField>
      </div>

      <TriggerPreview label={t('admin.triggersLabel')}>
        {t('admin.leapPreview', {
          direction,
          sensor: config.sensor || t('admin.previewSensor'),
          change: config.minChange ?? 0,
        })}
        {config.maxInterval ? ` ${t('admin.withinSeconds', { seconds: config.maxInterval })}` : ''}
      </TriggerPreview>
    </div>
  );
}
