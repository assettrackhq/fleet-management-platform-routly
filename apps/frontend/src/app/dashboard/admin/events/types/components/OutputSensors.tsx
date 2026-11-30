import { MAX_CAPTURED_SENSORS, type SensorType } from '@routly/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useRole, useSensorTypesInUse } from '@/hooks';
import type { EventTypeFormData } from '../types';

/**
 * The Output tab's sensors (#267): which sensor types' values each event of
 * this type stores at its moment. Only the types the organization's units
 * carry are offered — any other would only ever capture nothing — and one
 * already chosen stays listed so it can be taken off.
 */
export function OutputSensors() {
  const { t } = useTranslation();
  const { control, setValue, getValues } = useFormContext<EventTypeFormData>();
  const chosen = useWatch({ control, name: 'outputConfig.sensors' }) ?? [];
  const { data, isLoading, error } = useSensorTypesInUse(useRole().isAdmin);

  const offered = data ?? [];
  const known = new Set<string>(offered.map((row) => row.type));
  const options = [
    ...offered,
    ...chosen.filter((type) => !known.has(type)).map((type) => ({ type, units: 0 })),
  ];
  const full = chosen.length >= MAX_CAPTURED_SENSORS;

  const toggle = (type: SensorType) => {
    const next = chosen.includes(type)
      ? chosen.filter((existing) => existing !== type)
      : [...chosen, type];
    setValue(
      'outputConfig',
      { ...getValues('outputConfig'), sensors: next },
      { shouldDirty: true }
    );
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-foreground">
        {t('sensorCapture.outputTitle')}
      </legend>
      <p className="mb-3 text-sm text-muted-foreground">{t('sensorCapture.outputHint')}</p>
      {error && options.length === 0 ? (
        <p className="text-sm text-error">{t('sensorCapture.loadFailed')}</p>
      ) : !isLoading && options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('sensorCapture.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
          {options.map(({ type, units }) => {
            const selected = chosen.includes(type);
            return (
              <Button
                key={type}
                type="button"
                variant={selected ? 'default' : 'outline'}
                aria-pressed={selected}
                disabled={!selected && full}
                onClick={() => toggle(type)}
                className="min-h-11 justify-between gap-2"
              >
                <span className="truncate">{t(`unitSensors.types.${type}`)}</span>
                <span className="shrink-0 text-xs opacity-70">
                  {units > 0
                    ? t('sensorCapture.units', { count: units })
                    : t('sensorCapture.noUnits')}
                </span>
              </Button>
            );
          })}
        </div>
      )}
      {full && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('sensorCapture.limit', { max: MAX_CAPTURED_SENSORS })}
        </p>
      )}
    </fieldset>
  );
}
