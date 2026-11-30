import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Label } from '@/components/ui';
import type { EventTypeFormData, TriggerType } from '../types';
import { TRIGGER_TYPES } from '../types';
import { defaultTriggerConfig } from './triggerDefaults';
import { DigitalInputConfig } from './triggers/DigitalInputConfig';
import { DurationConfig } from './triggers/DurationConfig';
import { ExpressionConfig } from './triggers/ExpressionConfig';
import { GeofenceConfig } from './triggers/GeofenceConfig';
import { RangeConfig } from './triggers/RangeConfig';
import { SensorLeapConfig } from './triggers/SensorLeapConfig';
import { SensorValueConfig } from './triggers/SensorValueConfig';
import { ThresholdConfig } from './triggers/ThresholdConfig';

export function TriggerTab() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { control, setValue } = useFormContext<EventTypeFormData>();

  const triggerType = useWatch({ control, name: 'triggerType' });

  const handleTriggerTypeChange = (newType: TriggerType) => {
    setValue('triggerType', newType, { shouldDirty: true });
    // Another type reads another shape: start from that type's own settings.
    setValue('triggerConfig', defaultTriggerConfig(newType), { shouldDirty: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <Label id={`${fieldId}-trigger-type`} className="block mb-2">
          {t('admin.triggerType')} <span className="text-error">*</span>
        </Label>
        <fieldset
          aria-labelledby={`${fieldId}-trigger-type`}
          className="min-w-0 grid grid-cols-2 md:grid-cols-4 gap-2"
        >
          {TRIGGER_TYPES.map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={triggerType === type ? 'default' : 'outline'}
              aria-pressed={triggerType === type}
              onClick={() => handleTriggerTypeChange(type)}
            >
              {t(`events.triggerTypes.${type}` as 'events.triggerTypes.THRESHOLD')}
            </Button>
          ))}
        </fieldset>
      </div>

      <div className="p-4 bg-secondary/50 border border-border rounded-md">
        <h3 className="text-sm font-medium text-foreground mb-4">
          {t('vehicles.triggerConfiguration')}:{' '}
          {t(`events.triggerTypes.${triggerType}` as 'events.triggerTypes.THRESHOLD')}
        </h3>
        <TriggerConfig type={triggerType} />
      </div>
    </div>
  );
}

/**
 * A component rather than a helper, because the fallback needs the hook and a
 * plain function calling one breaks the rules of hooks.
 */
function TriggerConfig({ type }: { type: TriggerType }) {
  const { t } = useTranslation();
  switch (type) {
    case 'THRESHOLD':
      return <ThresholdConfig />;
    case 'RANGE':
      return <RangeConfig />;
    case 'DURATION':
      return <DurationConfig />;
    case 'GEOFENCE':
      return <GeofenceConfig />;
    case 'SENSOR_VALUE':
      return <SensorValueConfig />;
    case 'SENSOR_LEAP':
      return <SensorLeapConfig />;
    case 'DIGITAL_INPUT':
      return <DigitalInputConfig />;
    case 'EXPRESSION':
      return <ExpressionConfig />;
    default:
      return <p className="text-muted-foreground">{t('admin.unknownTrigger')}</p>;
  }
}
