import { Loader2, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, TEXTAREA_CONTROL } from '@/components/ui';
import { checkUnitSensor, type SensorCheck as Result, type UnitSensorInput } from '@/lib/api';
import { formatDateTime } from '@/lib/locale';
import { Labeled } from './SensorSettings';

interface SensorCheckProps {
  vehicleId: string;
  sensorId?: string;
  draft: () => UnitSensorInput;
}

/**
 * The editor's live preview: the sensor as it stands in the form, read from
 * the unit's last messages (or one pasted) through validate-sensors — the
 * resolver and normalizer ingest runs, with nothing saved.
 */
export function SensorCheck({ vehicleId, sensorId, draft }: SensorCheckProps) {
  const { t } = useTranslation();
  const [raw, setRaw] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setError(null);
    let message: Record<string, unknown> | undefined;
    if (raw.trim()) {
      try {
        message = JSON.parse(raw);
      } catch {
        setError(t('vehicles.preview.notJson'));
        return;
      }
    }
    setBusy(true);
    try {
      setResult(await checkUnitSensor(vehicleId, draft(), { sensorId, message }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('vehicles.preview.failed'));
    } finally {
      setBusy(false);
    }
  };

  const readings = result?.readings ?? [];
  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <p className="text-xs font-medium text-foreground">{t('unitSensors.preview.title')}</p>
      <p className="text-xs text-muted-foreground">{t('unitSensors.preview.hint')}</p>
      <Labeled label={t('unitSensors.preview.message')}>
        {(id) => (
          <textarea
            id={id}
            rows={3}
            spellCheck={false}
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            placeholder='{"timestamp":1760000000,"can.fuel.level":63}'
            className={`${TEXTAREA_CONTROL} font-mono text-xs`}
          />
        )}
      </Labeled>
      <Button type="button" variant="outline" className="min-h-11" onClick={run} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <PlayCircle className="size-4" />}
        {t('unitSensors.preview.run')}
      </Button>
      {error && <p className="text-sm text-error">{error}</p>}
      {result?.errors.map((message) => (
        <p key={message} className="text-sm text-error">
          {message}
        </p>
      ))}
      {result?.warnings.map((message) => (
        <p key={message} className="text-sm text-warning">
          {message}
        </p>
      ))}
      {result && result.errors.length === 0 && (
        <dl className="space-y-1 text-sm">
          {readings.length === 0 && (
            <p className="text-muted-foreground">{t('unitSensors.preview.empty')}</p>
          )}
          {readings.map((reading, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: readings are ordered, not identified
            <div key={i} className="flex justify-between gap-3">
              <dt className="text-muted-foreground tabular-nums">
                {reading.timestamp ? formatDateTime(new Date(reading.timestamp)) : '—'}
              </dt>
              <dd className="font-mono text-xs text-foreground">
                {reading.converted || reading.raw === null || reading.raw === undefined
                  ? null
                  : `${String(reading.raw)} → `}
                {reading.value === null || reading.value === undefined
                  ? '—'
                  : String(reading.value)}
                {reading.converted && (
                  <span className="ml-1 font-sans text-muted-foreground">
                    {t('unitSensors.preview.converted')}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
