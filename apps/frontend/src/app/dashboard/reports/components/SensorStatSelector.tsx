import { parseSensorStatKey, type SensorStatKey } from '@routly/shared';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui';
import { sensorStatGroups } from '../sensorStatColumns';

interface SensorStatSelectorProps {
  value: SensorStatKey[];
  onChange: (value: SensorStatKey[]) => void;
}

const GROUPS = sensorStatGroups();

/** The sensor figures an objects report can add as columns, grouped by sensor. */
export function SensorStatSelector({ value, onChange }: SensorStatSelectorProps) {
  const { t } = useTranslation();
  const toggle = (key: SensorStatKey) =>
    onChange(value.includes(key) ? value.filter((entry) => entry !== key) : [...value, key]);

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium text-foreground">{t('reports.sensorStats')}</h3>
        <p className="text-xs text-muted-foreground">{t('reports.sensorStatsHint')}</p>
      </div>
      <div className="space-y-2">
        {GROUPS.map((group) => (
          <div key={group.type} className="flex flex-wrap items-center gap-2">
            <span className="w-40 shrink-0 text-sm text-foreground">
              {t(`unitSensors.types.${group.type}` as never)}
            </span>
            {group.keys.map((key) => (
              <label
                key={key}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-2 text-sm transition-colors ${
                  value.includes(key)
                    ? 'border-accent bg-accent/5'
                    : 'border-border hover:bg-secondary/50'
                }`}
              >
                <Checkbox checked={value.includes(key)} onChange={() => toggle(key)} />
                <span className="text-foreground">
                  {t(`sensorStats.statistics.${parseSensorStatKey(key)?.statistic}` as never)}
                </span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
