import type { RangeTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input } from '@/components/ui';
import { TriggerField, TriggerPreview } from './triggerFields';
import { optionalNumber, useTriggerConfig } from './useTriggerConfig';

export function RangeConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { config, updateConfig } = useTriggerConfig<RangeTriggerConfig>();

  return (
    <div className="space-y-4">
      <TriggerField id={`${fieldId}-field`} label={t('admin.parameter')} required>
        <Input
          id={`${fieldId}-field`}
          className="w-full"
          type="text"
          value={config.field ?? ''}
          onChange={(e) => updateConfig('field', e.target.value)}
          placeholder={t('admin.egSpeed')}
        />
      </TriggerField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TriggerField id={`${fieldId}-min`} label={t('admin.minimum')}>
          <Input
            id={`${fieldId}-min`}
            className="w-full"
            type="number"
            value={config.min ?? ''}
            onChange={(e) => updateConfig('min', optionalNumber(e.target.value))}
            placeholder={t('admin.lowerBound')}
          />
        </TriggerField>

        <TriggerField id={`${fieldId}-max`} label={t('admin.maximum')}>
          <Input
            id={`${fieldId}-max`}
            className="w-full"
            type="number"
            value={config.max ?? ''}
            onChange={(e) => updateConfig('max', optionalNumber(e.target.value))}
            placeholder={t('admin.upperBound')}
          />
        </TriggerField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex items-center gap-3">
          <Checkbox
            id="inRange"
            checked={config.inRange ?? true}
            onChange={(e) => updateConfig('inRange', e.target.checked)}
          />
          <label htmlFor="inRange" className="text-sm text-foreground">
            {t('admin.withinRange')}
          </label>
        </div>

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
        {config.min ?? '?'} {'<='} {config.field || t('admin.previewParameter')} {'<='}{' '}
        {config.max ?? '?'}
        {config.unit ? ` ${config.unit}` : ''}
        {!config.inRange && ` ${t('admin.outsideRange')}`}
      </TriggerPreview>
    </div>
  );
}
