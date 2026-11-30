import type { DigitalInputTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, SegmentedControl } from '@/components/ui';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import { TriggerField, TriggerPreview } from './triggerFields';
import { useTriggerConfig } from './useTriggerConfig';

const TRIGGER_ON_OPTIONS = [
  { value: 'on', labelKey: 'admin.turnOn' },
  { value: 'off', labelKey: 'admin.turnOff' },
  { value: 'change', labelKey: 'admin.anyChange' },
] as const;

export function DigitalInputConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const localise = useLocalisedOptions();
  const { config, updateConfig } = useTriggerConfig<DigitalInputTriggerConfig>();
  const triggerOn = t(
    TRIGGER_ON_OPTIONS.find((o) => o.value === config.triggerOn)?.labelKey ?? 'admin.turnOn'
  );

  return (
    <div className="space-y-4">
      <TriggerField
        id={`${fieldId}-input-number`}
        label={t('admin.inputNumber')}
        required
        hint={t('admin.inputNumberHint')}
      >
        <Input
          id={`${fieldId}-input-number`}
          className="w-full"
          type="number"
          value={config.inputNumber ?? 0}
          onChange={(e) => updateConfig('inputNumber', parseInt(e.target.value, 10))}
          min={0}
          max={31}
        />
      </TriggerField>

      <TriggerField label={t('admin.triggerOn')} required>
        <SegmentedControl
          aria-label={t('admin.triggerOn')}
          options={localise(TRIGGER_ON_OPTIONS)}
          value={config.triggerOn}
          onChange={(v) => updateConfig('triggerOn', v)}
        />
      </TriggerField>

      <TriggerPreview label={t('admin.triggersLabel')}>
        {t('admin.inputPreview', { number: config.inputNumber ?? 0 })} - {triggerOn}
      </TriggerPreview>
    </div>
  );
}
