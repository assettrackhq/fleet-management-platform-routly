import type { SensorValueTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui';
import { OPERATOR_SYMBOLS } from '../../types';
import { OperatorSelect, TriggerField, TriggerPreview } from './triggerFields';
import { useTriggerConfig } from './useTriggerConfig';

export function SensorValueConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { config, updateConfig } = useTriggerConfig<SensorValueTriggerConfig>();

  return (
    <div className="space-y-4">
      <TriggerField
        id={`${fieldId}-sensor`}
        label={t('admin.sensorName')}
        required
        hint={t('admin.sensorNameHint')}
      >
        <Input
          id={`${fieldId}-sensor`}
          className="w-full"
          type="text"
          value={config.sensor ?? ''}
          onChange={(e) => updateConfig('sensor', e.target.value)}
          placeholder={t('admin.egFuelLevel')}
        />
      </TriggerField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TriggerField id={`${fieldId}-operator`} label={t('admin.operator')} required>
          <OperatorSelect
            id={`${fieldId}-operator`}
            value={config.operator ?? 'gt'}
            onChange={(op) => updateConfig('operator', op)}
          />
        </TriggerField>

        <TriggerField id={`${fieldId}-value`} label={t('admin.value')} required>
          <Input
            id={`${fieldId}-value`}
            className="w-full"
            type="number"
            value={config.value ?? 0}
            onChange={(e) => updateConfig('value', parseFloat(e.target.value))}
          />
        </TriggerField>
      </div>

      <TriggerPreview label={t('admin.conditionLabel')}>
        {config.sensor || t('admin.previewSensor')} {OPERATOR_SYMBOLS[config.operator ?? 'gt']}{' '}
        {config.value ?? 0}
      </TriggerPreview>
    </div>
  );
}
