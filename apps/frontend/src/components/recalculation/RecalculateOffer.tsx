import { Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Input, Label } from '@/components/ui';
import { type RecalculationModule, useRecalculation, useStartRecalculation } from '@/hooks';
import { toDateInputValue } from '@/lib/dates';

const MAX_DAYS = 7;
const DAY_MS = 86_400_000;

interface RecalculateOfferProps {
  /** What is recalculated: fills and drains, or trips. */
  module: RecalculationModule;
  vehicleId: string;
  /** Shown after a save; the progress of a run for this unit shows regardless. */
  open: boolean;
  onClose: () => void;
}

/**
 * After a unit's settings change — its fuel module (#114) or its trip
 * detection (#115): recalculate for a chosen period, at most the week raw
 * messages are kept. The work runs in the background, one recalculation per
 * module and organisation at a time; this polls it.
 */
export function RecalculateOffer({ module, vehicleId, open, onClose }: RecalculateOfferProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: current } = useRecalculation(module);
  const start = useStartRecalculation(module);
  const today = new Date();
  const [from, setFrom] = useState(toDateInputValue(new Date(today.getTime() - 6 * DAY_MS)));
  const [to, setTo] = useState(toDateInputValue(today));

  const mine = current?.vehicleId === vehicleId ? current : null;
  const fromAt = new Date(`${from}T00:00:00`);
  const toAt = new Date(new Date(`${to}T00:00:00`).getTime() + DAY_MS);
  const days = (toAt.getTime() - fromAt.getTime()) / DAY_MS;
  const valid = Number.isFinite(days) && days > 0 && days <= MAX_DAYS;

  const run = async () => {
    try {
      await start.mutateAsync({
        vehicleId,
        from: fromAt.toISOString(),
        to: new Date(Math.min(toAt.getTime(), Date.now())).toISOString(),
      });
      toast.success(t('recalculation.started'));
      onClose();
    } catch (error) {
      const busy = error instanceof Error && /already running/i.test(error.message);
      toast.error(busy ? t('recalculation.busy') : t('unitProps.section.failed'), {
        description: !busy && error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <div aria-live="polite">
      {mine ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {mine.state === 'running'
            ? t('recalculation.running', { done: mine.chunksDone, total: mine.chunksTotal })
            : mine.state === 'done'
              ? t('recalculation.done', {
                  added: mine.eventsAdded,
                  removed: mine.eventsRemoved,
                })
              : t('recalculation.failed', { error: mine.error ?? '' })}
        </p>
      ) : null}
      {open ? (
        <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3">
          <p className="text-sm text-foreground">{t(`recalculation.offer.${module}`)}</p>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <div>
              <Label htmlFor={`${id}-from`} className="mb-1 block text-xs text-muted-foreground">
                {t('recalculation.from')}
              </Label>
              <Input
                id={`${id}-from`}
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`${id}-to`} className="mb-1 block text-xs text-muted-foreground">
                {t('recalculation.to')}
              </Label>
              <Input
                id={`${id}-to`}
                type="date"
                value={to}
                min={from}
                max={toDateInputValue(today)}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <Button type="button" onClick={run} disabled={!valid || start.isPending}>
              {start.isPending && <Loader2 className="size-4 animate-spin" />}
              {t('recalculation.start')}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('recalculation.dismiss')}
            </Button>
          </div>
          <p className={valid ? 'mt-1 text-xs text-muted-foreground' : 'mt-1 text-xs text-error'}>
            {t('recalculation.maxDays')}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t(`recalculation.limit.${module}`)}</p>
        </div>
      ) : null}
    </div>
  );
}
