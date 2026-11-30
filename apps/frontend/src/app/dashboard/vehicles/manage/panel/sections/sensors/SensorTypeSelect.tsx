import { SENSOR_GROUPS, SENSOR_TYPE_KEYS, SENSOR_TYPES, type SensorType } from '@routly/shared';
import { useTranslation } from 'react-i18next';
import { SELECT_CONTROL } from '@/components/ui';
import { Labeled } from './SensorSettings';

interface SensorTypeSelectProps {
  value: SensorType;
  /** A saved sensor keeps its type: it is what everything reads it by. */
  disabled: boolean;
  onChange: (type: SensorType) => void;
}

/** The fixed sensor types, grouped as the catalogue groups them. */
export function SensorTypeSelect({ value, disabled, onChange }: SensorTypeSelectProps) {
  const { t } = useTranslation();
  return (
    <Labeled label={t('unitSensors.fields.type')}>
      {(id) => (
        <select
          id={id}
          className={SELECT_CONTROL}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value as SensorType)}
        >
          {SENSOR_GROUPS.map((group) => (
            <optgroup key={group} label={t(`unitSensors.groups.${group}`)}>
              {SENSOR_TYPE_KEYS.filter((type) => SENSOR_TYPES[type].group === group).map((type) => (
                <option key={type} value={type}>
                  {t(`unitSensors.types.${type}`)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </Labeled>
  );
}
