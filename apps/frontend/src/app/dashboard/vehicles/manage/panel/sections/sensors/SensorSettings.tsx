import { SENSOR_TYPES } from '@routly/shared';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Label, SELECT_CONTROL, Switch } from '@/components/ui';
import type { SensorFormValues } from './sensorForm';

/** A label above its control. */
export function Labeled({
  label,
  children,
}: {
  label: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </Label>
      {children(id)}
    </div>
  );
}

/** The device units a channel converts from, under the names the old mapping used. */
const SOURCE_UNITS: Record<string, string[]> = {
  speed: ['kmh', 'ms'],
  mileage: ['km', 'm'],
  external_voltage: ['v', 'mv'],
  battery_level: ['v', 'mv'],
};

interface SensorSettingsProps {
  values: SensorFormValues;
  /** Whether this sensor fills its type's channel (the first of its type). */
  isChannel: boolean;
  setConfig: (key: string, value: unknown) => void;
}

/** How the reading is taken, for the settings the sensor's type has. */
export function SensorSettings({ values, isChannel, setConfig }: SensorSettingsProps) {
  const { t } = useTranslation();
  const config = values.config;
  const kind = SENSOR_TYPES[values.type].value;
  const num = (key: string) => (typeof config[key] === 'number' ? String(config[key]) : '');
  const setNum = (key: string, raw: string) => {
    const parsed = Number(raw);
    setConfig(key, raw.trim() === '' || !Number.isFinite(parsed) ? undefined : parsed);
  };
  const numberField = (key: string, label: string) => (
    <Labeled label={label}>
      {(id) => (
        <Input
          id={id}
          type="number"
          step="any"
          value={num(key)}
          onChange={(event) => setNum(key, event.target.value)}
        />
      )}
    </Labeled>
  );

  if (values.formula) return null;
  const units = isChannel ? SOURCE_UNITS[values.type] : undefined;

  return (
    <div className="grid gap-3 @lg:grid-cols-2">
      {units && (
        <Labeled label={t('unitSensors.fields.sourceUnit')}>
          {(id) => (
            <select
              id={id}
              className={SELECT_CONTROL}
              value={typeof config.unit === 'string' ? config.unit : units[0]}
              onChange={(event) => setConfig('unit', event.target.value)}
            >
              {units.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          )}
        </Labeled>
      )}
      {isChannel &&
        values.type === 'mileage' &&
        numberField('offset', t('unitSensors.fields.offset'))}
      {isChannel && values.type === 'fuel_level' && (
        <>
          <Labeled label={t('unitSensors.fields.fuelType')}>
            {(id) => (
              <select
                id={id}
                className={SELECT_CONTROL}
                value={typeof config.type === 'string' ? config.type : 'liters'}
                onChange={(event) => setConfig('type', event.target.value)}
              >
                {(['liters', 'percent', 'raw'] as const).map((type) => (
                  <option key={type} value={type}>
                    {t(`unitSensors.fuelTypes.${type}`)}
                  </option>
                ))}
              </select>
            )}
          </Labeled>
          {numberField('tankVolume', t('unitSensors.fields.tankVolume'))}
          {numberField('invalidAtOrAbove', t('unitSensors.fields.invalidAtOrAbove'))}
        </>
      )}
      {kind === 'number' && !isChannel && numberField('scale', t('unitSensors.fields.scale'))}
      {kind === 'number' && !isChannel && numberField('offset', t('unitSensors.fields.offset'))}
      {kind === 'boolean' && (
        <>
          {numberField('bit', t('unitSensors.fields.bit'))}
          <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
            <Switch
              checked={config.invert === true}
              onCheckedChange={(checked) => setConfig('invert', checked)}
            />
            {t('unitSensors.fields.invert')}
          </label>
        </>
      )}
    </div>
  );
}
