import type { DurationCondition, DurationTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { OPERATOR_SYMBOLS } from '../../types';
import { OperatorSelect, TriggerField, TriggerPreview } from './triggerFields';
import { optionalNumber, useTriggerConfig } from './useTriggerConfig';

/** Seconds a field must meet a comparison: `{ condition: { field, operator, value }, minDuration }`. */
export function DurationConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { config, updateConfig } = useTriggerConfig<DurationTriggerConfig>();
  const condition: Partial<DurationCondition> = config.condition ?? {};
  const updateCondition = (key: keyof DurationCondition, value: unknown) =>
    updateConfig('condition', { ...condition, [key]: value });

  const operator = condition.operator ?? 'eq';
  const previewCondition = `${condition.field || t('admin.previewParameter')} ${OPERATOR_SYMBOLS[operator]} ${condition.value ?? 0}`;
  const previewRange = `${config.minDuration ?? 0}${config.maxDuration ? `-${config.maxDuration}` : '+'}`;

  return (
    <div className="space-y-4">
      <div>
        <Label id={`${fieldId}-condition`} className="block mb-1">
          {t('admin.condition')}
          <span className="text-error"> *</span>
        </Label>
        <fieldset
          aria-labelledby={`${fieldId}-condition`}
          className="min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <Input
            className="w-full"
            type="text"
            aria-label={t('admin.parameter')}
            value={condition.field ?? ''}
            onChange={(e) => updateCondition('field', e.target.value)}
            placeholder={t('admin.egSpeed')}
          />
          <OperatorSelect
            aria-label={t('admin.operator')}
            value={operator}
            onChange={(op) => updateCondition('operator', op)}
          />
          <Input
            className="w-full"
            type="number"
            aria-label={t('admin.value')}
            value={condition.value ?? 0}
            onChange={(e) => updateCondition('value', parseFloat(e.target.value))}
          />
        </fieldset>
        <p className="mt-1 text-xs text-muted-foreground">{t('admin.conditionHint')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TriggerField id={`${fieldId}-min-duration`} label={t('admin.minDuration')} required>
          <Input
            id={`${fieldId}-min-duration`}
            className="w-full"
            type="number"
            value={config.minDuration ?? 0}
            onChange={(e) => updateConfig('minDuration', parseInt(e.target.value, 10))}
            min={0}
          />
        </TriggerField>

        <TriggerField id={`${fieldId}-max-duration`} label={t('admin.maxDuration')}>
          <Input
            id={`${fieldId}-max-duration`}
            className="w-full"
            type="number"
            value={config.maxDuration ?? ''}
            onChange={(e) => updateConfig('maxDuration', optionalNumber(e.target.value, true))}
            min={1}
            placeholder={t('admin.noLimit')}
          />
        </TriggerField>
      </div>

      <TriggerPreview label={t('admin.triggersWhenLabel')}>
        {t('admin.durationPreview', {
          condition: previewCondition,
          duration: t('admin.durationSeconds', { range: previewRange }),
        })}
      </TriggerPreview>
    </div>
  );
}
