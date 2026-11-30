import { SENSOR_TYPES } from '@routly/shared';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, SELECT_CONTROL, Switch } from '@/components/ui';
import type { UnitSensor } from '@/lib/api';
import { CalculationTable } from './CalculationTable';
import { SensorCheck } from './SensorCheck';
import { Labeled, SensorSettings } from './SensorSettings';
import { SensorTypeSelect } from './SensorTypeSelect';
import { blankSensor, type SensorFormValues, toSensorInput } from './sensorForm';

interface SensorEditorProps {
  vehicleId: string;
  /** The saved sensor being edited; absent for a new one. */
  sensor?: UnitSensor;
  initial: SensorFormValues;
  others: UnitSensor[];
  /** Parameters the unit's device type is known to send, offered as suggestions. */
  hints: string[];
  busy: boolean;
  onSave: (values: SensorFormValues) => void;
  onCancel: () => void;
}

/** One sensor's settings, with its calculation table and a try-it against real messages. */
export function SensorEditor(props: SensorEditorProps) {
  const { vehicleId, sensor, initial, others, hints, busy, onSave, onCancel } = props;
  const { t } = useTranslation();
  const [values, setValues] = useState(initial);
  const set = <K extends keyof SensorFormValues>(key: K, value: SensorFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const setConfig = (key: string, value: unknown) =>
    setValues((current) => {
      const config = { ...current.config };
      if (value === undefined) delete config[key];
      else config[key] = value;
      return { ...current, config };
    });

  const kind = SENSOR_TYPES[values.type].value;
  const sameType = others.filter((o) => o.type === values.type && o.id !== sensor?.id);
  const isChannel = sensor
    ? sensor.channel !== null
    : 'channel' in SENSOR_TYPES[values.type] && sameType.length === 0;
  const taken = others.filter((o) => o.id !== sensor?.id).map((o) => o.name);
  const listId = `sensor-hints-${sensor?.id ?? 'new'}`;

  const text = (key: 'name' | 'unit' | 'description' | 'fallbacks', label: string) => (
    <Labeled label={label}>
      {(id) => (
        <Input id={id} value={values[key]} onChange={(event) => set(key, event.target.value)} />
      )}
    </Labeled>
  );
  const number = (key: 'minValue' | 'maxValue' | 'lowerBound' | 'upperBound', label: string) => (
    <Labeled label={label}>
      {(id) => (
        <Input
          id={id}
          type="number"
          step="any"
          value={values[key]}
          onChange={(event) => set(key, event.target.value)}
        />
      )}
    </Labeled>
  );
  const toggle = (key: 'formula' | 'showInTooltip' | 'showInTable', label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
      <Switch checked={values[key]} onCheckedChange={(checked) => set(key, checked)} />
      {label}
    </label>
  );

  return (
    <form
      className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(values);
      }}
    >
      <div className="grid gap-3 @lg:grid-cols-2">
        <SensorTypeSelect
          value={values.type}
          disabled={Boolean(sensor)}
          onChange={(type) =>
            setValues({ ...blankSensor(type, taken), parameter: values.parameter })
          }
        />
        {text('name', t('unitSensors.fields.name'))}
        <div className="@lg:col-span-2">
          <Labeled
            label={
              values.formula ? t('unitSensors.fields.formula') : t('unitSensors.fields.parameter')
            }
          >
            {(id) => (
              <Input
                id={id}
                list={values.formula ? undefined : listId}
                className="font-mono"
                value={values.parameter}
                placeholder={values.formula ? '$doorFront and $speed > 5' : 'can.fuel.level'}
                onChange={(event) => set('parameter', event.target.value)}
              />
            )}
          </Labeled>
          <datalist id={listId}>
            {hints.map((hint) => (
              <option key={hint} value={hint} />
            ))}
          </datalist>
        </div>
        {!isChannel && toggle('formula', t('unitSensors.fields.formulaToggle'))}
        {!values.formula && text('fallbacks', t('unitSensors.fields.fallbacks'))}
        {text('unit', t('unitSensors.fields.unit'))}
        <Labeled label={t('unitSensors.fields.validator')}>
          {(id) => (
            <select
              id={id}
              className={SELECT_CONTROL}
              value={values.validatorId}
              onChange={(event) => set('validatorId', event.target.value)}
            >
              <option value="">{t('unitSensors.fields.noValidator')}</option>
              {others
                .filter((o) => o.id !== sensor?.id)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
          )}
        </Labeled>
      </div>

      <SensorSettings values={values} isChannel={isChannel} setConfig={setConfig} />

      {kind === 'number' && !values.formula && (
        <CalculationTable rows={values.table} onChange={(table) => set('table', table)} />
      )}

      <div className="grid gap-3 @lg:grid-cols-2">
        {kind === 'number' && number('minValue', t('unitSensors.fields.minValue'))}
        {kind === 'number' && number('maxValue', t('unitSensors.fields.maxValue'))}
        {!values.formula && number('lowerBound', t('unitSensors.fields.lowerBound'))}
        {!values.formula && number('upperBound', t('unitSensors.fields.upperBound'))}
        {/* note: smoothing is stored (and carried through an edit by sensorForm) but nothing
            applies it yet, so it has no control here; showing one when the resolver averages. */}
        {text('description', t('unitSensors.fields.description'))}
        {toggle('showInTooltip', t('unitSensors.fields.showInTooltip'))}
        {toggle('showInTable', t('unitSensors.fields.showInTable'))}
      </div>

      <SensorCheck
        vehicleId={vehicleId}
        sensorId={sensor?.id}
        draft={() => toSensorInput(values)}
      />

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={onCancel}
          disabled={busy}
        >
          {t('unitSensors.cancel')}
        </Button>
        <Button
          type="submit"
          className="min-h-11"
          disabled={busy || !values.name.trim() || !values.parameter.trim()}
        >
          {busy && <Loader2 className="size-4 animate-spin" />}
          {t('unitSensors.save')}
        </Button>
      </div>
    </form>
  );
}
