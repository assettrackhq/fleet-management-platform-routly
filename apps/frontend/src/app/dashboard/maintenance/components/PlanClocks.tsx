import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';

export interface PlanClockValues {
  km: string;
  hours: string;
  days: string;
  leadKm: string;
  leadHours: string;
  leadDays: string;
  lastAt: string;
  lastKm: string;
  lastHours: string;
}

interface PlanClocksProps {
  values: PlanClockValues;
  onChange: (values: PlanClockValues) => void;
  /** Locked once the journal owns the origin. */
  originLocked: boolean;
  /** Templates have no origin: the first interval counts from stamping. */
  withOrigin?: boolean;
}

/**
 * The three clocks a plan runs on, how early each one warns, and where the
 * first interval counts from. An empty field means that clock does not apply,
 * not zero.
 */
export function PlanClocks({ values, onChange, originLocked, withOrigin = true }: PlanClocksProps) {
  const { t } = useTranslation();
  const set = (key: keyof PlanClockValues) => (event: React.ChangeEvent<HTMLInputElement>) =>
    onChange({ ...values, [key]: event.target.value });

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-km">{t('maintenance.everyKm')}</Label>
          <Input
            id="plan-km"
            type="number"
            min={1}
            value={values.km}
            onChange={set('km')}
            placeholder="10000"
          />
        </div>
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-hours">{t('maintenance.everyHours')}</Label>
          <Input
            id="plan-hours"
            type="number"
            min={1}
            value={values.hours}
            onChange={set('hours')}
            placeholder="250"
          />
        </div>
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-days">{t('maintenance.everyDays')}</Label>
          <Input
            id="plan-days"
            type="number"
            min={1}
            value={values.days}
            onChange={set('days')}
            placeholder="365"
          />
        </div>
      </div>
      <p className="-mt-2 text-muted-foreground text-xs">{t('maintenance.intervalHint')}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-lead-km">{t('maintenance.leadKm')}</Label>
          <Input
            id="plan-lead-km"
            type="number"
            min={1}
            value={values.leadKm}
            onChange={set('leadKm')}
          />
        </div>
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-lead-hours">{t('maintenance.leadHours')}</Label>
          <Input
            id="plan-lead-hours"
            type="number"
            min={1}
            value={values.leadHours}
            onChange={set('leadHours')}
          />
        </div>
        <div className="flex flex-col justify-between gap-1.5">
          <Label htmlFor="plan-lead-days">{t('maintenance.leadDays')}</Label>
          <Input
            id="plan-lead-days"
            type="number"
            min={1}
            value={values.leadDays}
            onChange={set('leadDays')}
          />
        </div>
      </div>
      <p className="-mt-2 text-muted-foreground text-xs">{t('maintenance.leadHint')}</p>

      {withOrigin && (
        <fieldset disabled={originLocked} className="flex flex-col gap-2 disabled:opacity-60">
          <span className="font-medium text-sm">{t('maintenance.lastServiceTitle')}</span>
          {originLocked && (
            <p className="text-muted-foreground text-xs">{t('maintenance.lastServiceLocked')}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="flex flex-col justify-between gap-1.5">
              <Label htmlFor="plan-last-at">{t('maintenance.lastServiceAt')}</Label>
              <Input id="plan-last-at" type="date" value={values.lastAt} onChange={set('lastAt')} />
            </div>
            <div className="flex flex-col justify-between gap-1.5">
              <Label htmlFor="plan-last-km">{t('maintenance.lastServiceKm')}</Label>
              <Input
                id="plan-last-km"
                type="number"
                min={0}
                value={values.lastKm}
                onChange={set('lastKm')}
              />
            </div>
            <div className="flex flex-col justify-between gap-1.5">
              <Label htmlFor="plan-last-hours">{t('maintenance.lastServiceHours')}</Label>
              <Input
                id="plan-last-hours"
                type="number"
                min={0}
                value={values.lastHours}
                onChange={set('lastHours')}
              />
            </div>
          </div>
        </fieldset>
      )}
    </>
  );
}
