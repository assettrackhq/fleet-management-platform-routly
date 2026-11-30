import type { ThresholdTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui';
import { OPERATOR_SYMBOLS } from '../../types';
import { OperatorSelect, TriggerField, TriggerPreview } from './triggerFields';
import { useTriggerConfig } from './useTriggerConfig';

export function ThresholdConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { config, updateConfig } = useTriggerConfig<ThresholdTriggerConfig>();

  return (
    <div className="space-y-4">
      <TriggerField
        id={`${fieldId}-field`}
        label={t('admin.parameter')}
        required
        hint={t('admin.parameterHint')}
      >
        <Input
          id={`${fieldId}-field`}
          className="w-full"
          type="text"
          value={config.field ?? ''}
          onChange={(e) => updateConfig('field', e.target.value)}
          placeholder={t('admin.egSpeed')}
        />
      </TriggerField>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

        <TriggerField id={`${fieldId}-unit`} label={t('admin.unit')}>
          <Input
            id={`${fieldId}-unit`}
            className="w-full"
            type="text"
            value={config.unit ?? ''}
            onChange={(e) => updateConfig('unit', e.target.value)}
            placeholder={t('admin.egUnit')}
          />
        </TriggerField>
      </div>

      <TriggerPreview label={t('admin.conditionLabel')}>
        {config.field || t('admin.previewParameter')} {OPERATOR_SYMBOLS[config.operator ?? 'gt']}{' '}
        {config.value ?? 0}
        {config.unit ? ` ${config.unit}` : ''}
      </TriggerPreview>
    </div>
  );
}
