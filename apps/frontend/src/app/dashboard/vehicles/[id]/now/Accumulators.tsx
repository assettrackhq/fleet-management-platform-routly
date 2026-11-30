import type { AssetClass } from '@routly/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Input } from '@/components/ui';
import { useVehicleAccumulators } from '@/hooks/useVehicleAccumulators';
import { calibrateVehicleAccumulators } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { accumulatorKeys } from '@/lib/queryKeys';

/**
 * Odometer and engine hours — the two figures a service schedule is read off.
 *
 * Editable in place because the number that matters is the one on the vehicle's
 * own dashboard, and the two drift: this system starts counting the day a
 * tracker is fitted, and the vehicle had a life before that. Correcting it
 * moves an offset rather than the accumulated total, so what was observed stays
 * observed.
 *
 * A towed asset gets the odometer alone: it has no engine to count hours on.
 */
interface AccumulatorsProps {
  vehicleId: string;
  assetClass?: AssetClass;
}

export function Accumulators({ vehicleId, assetClass }: AccumulatorsProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [odometer, setOdometer] = useState('');
  const [hours, setHours] = useState('');

  const { data, isLoading } = useVehicleAccumulators(vehicleId);

  const calibrate = useMutation({
    mutationFn: (input: { odometerKm?: number; engineHours?: number }) =>
      calibrateVehicleAccumulators(vehicleId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accumulatorKeys.forVehicle(vehicleId) });
      setEditing(false);
      toast.success(t('vehicles.accumulatorsSaved'));
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : t('common.error'));
    },
  });

  if (isLoading || !data) return null;

  const hasEngine = assetClass !== 'UNPOWERED';

  const startEditing = () => {
    setOdometer(data.odometerKm.toFixed(0));
    setHours(data.engineHours.toFixed(1));
    setEditing(true);
  };

  const save = () => {
    const input: { odometerKm?: number; engineHours?: number } = {};
    // Only what was actually changed: sending both would reset the untouched
    // one to whatever was rendered, rounded.
    if (odometer !== '' && Number(odometer) !== Math.round(data.odometerKm)) {
      input.odometerKm = Number(odometer);
    }
    if (hasEngine && hours !== '' && Number(hours) !== Number(data.engineHours.toFixed(1))) {
      input.engineHours = Number(hours);
    }

    if (Object.keys(input).length === 0) {
      setEditing(false);
      return;
    }
    calibrate.mutate(input);
  };

  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t('vehicles.accumulators')}
        </h3>
        {editing ? null : (
          <Button
            variant="ghost"
            size="icon"
            className="-my-1 size-7"
            onClick={startEditing}
            aria-label={t('common.edit')}
          >
            <Pencil />
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t('vehicles.odometer')}</dt>
        <dd className="text-right text-foreground">
          {editing ? (
            <Input
              inputMode="numeric"
              value={odometer}
              onChange={(event) => setOdometer(event.target.value)}
              className="ml-auto w-32"
              aria-label={t('vehicles.odometer')}
            />
          ) : (
            <span className="tabular-nums">
              {data.odometerSource === 'gps' ? (
                // Worth saying: this reads a little short against the dashboard,
                // and the reason is the device, not the arithmetic.
                <span className="mr-2 text-xs text-muted-foreground">
                  {t('vehicles.odometerFromGps')}
                </span>
              ) : null}
              {formatNumber(Math.round(data.odometerKm))} {t('format.units.km')}
            </span>
          )}
        </dd>

        {hasEngine ? (
          <>
            <dt className="text-muted-foreground">{t('vehicles.engineHours')}</dt>
            <dd className="text-right text-foreground">
              {editing ? (
                <Input
                  inputMode="decimal"
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  className="ml-auto w-32"
                  aria-label={t('vehicles.engineHours')}
                />
              ) : (
                <span className="tabular-nums">
                  {t('vehicles.hoursValue', {
                    value: formatNumber(data.engineHours, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }),
                  })}
                </span>
              )}
            </dd>
          </>
        ) : null}
      </dl>

      {editing ? (
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" onClick={save} disabled={calibrate.isPending}>
            {t('common.save')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
