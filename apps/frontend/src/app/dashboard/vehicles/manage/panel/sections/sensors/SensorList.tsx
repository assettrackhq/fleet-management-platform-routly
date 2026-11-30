import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '@/components/ui';
import type { UnitSensor } from '@/lib/api';

interface SensorListProps {
  sensors: UnitSensor[];
  /** The unit's current readings, by the key a sensor reads as (channel or name). */
  values: Map<string, unknown>;
  canEdit: boolean;
  editingId: string | null;
  onEdit: (sensor: UnitSensor) => void;
  onRemove: (sensor: UnitSensor) => void;
}

function shown(value: unknown, unit: string | null): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? '✓' : '✗';
  return unit && typeof value === 'number' ? `${value} ${unit}` : String(value);
}

/** The unit's sensors with what each reads now. */
export function SensorList({
  sensors,
  values,
  canEdit,
  editingId,
  onEdit,
  onRemove,
}: SensorListProps) {
  const { t } = useTranslation();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1 pr-3 font-medium">{t('unitSensors.columns.name')}</th>
            <th className="py-1 pr-3 font-medium">{t('unitSensors.columns.parameter')}</th>
            <th className="py-1 pr-3 font-medium">{t('unitSensors.columns.value')}</th>
            {canEdit && <th className="py-1" />}
          </tr>
        </thead>
        <tbody>
          {sensors.map((sensor) => (
            <tr
              key={sensor.id}
              className={
                editingId === sensor.id
                  ? 'border-t border-border bg-muted/40'
                  : 'border-t border-border'
              }
            >
              <td className="py-1.5 pr-3">
                <span className="font-medium text-foreground">{sensor.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {t(`unitSensors.types.${sensor.type}`)}
                  {sensor.index > 1 ? ` ${sensor.index}` : ''}
                  {sensor.channel && (
                    <Badge variant="outline" className="ml-1.5 align-middle">
                      {t('unitSensors.channel')}
                    </Badge>
                  )}
                </span>
              </td>
              <td className="max-w-40 truncate py-1.5 pr-3 font-mono text-xs text-muted-foreground">
                {sensor.parameter}
              </td>
              <td className="py-1.5 pr-3 tabular-nums text-foreground">
                {shown(values.get(sensor.channel ?? sensor.name), sensor.unit)}
              </td>
              {canEdit && (
                <td className="py-1 text-right whitespace-nowrap">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={t('unitSensors.editLabel', { name: sensor.name })}
                    onClick={() => onEdit(sensor)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={t('unitSensors.removeLabel', { name: sensor.name })}
                    onClick={() => onRemove(sensor)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
