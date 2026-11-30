import { ModalShell } from '@routly/ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label, ModalFooter, Switch, TEXTAREA_CONTROL } from '@/components/ui';
import { useMaintenanceRecords } from '@/hooks';
import type { MaintenancePlanView, PlanInput } from '@/lib/api';
import { PlanClocks, type PlanClockValues } from './PlanClocks';
import { PlanVehicleSelect } from './PlanVehicleSelect';
import { clocksOf, EMPTY_CLOCKS, numberOrNull, originPatch } from './planFields';

interface PlanModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  /** The plan being edited, or null when this is a new one. */
  plan: MaintenancePlanView | null;
  /** Preselects the vehicle of a new plan: one created from a vehicle's page is for that vehicle. */
  defaultVehicleId?: string;
  onClose: () => void;
  onSubmit: (input: PlanInput) => Promise<void>;
}

/**
 * A plan with all its clocks and whether it is on at all. The origin locks
 * once the journal owns it — editing it by hand would fork the plan from its
 * own history, and the backend refuses with a 409.
 */
export function PlanModal({
  isOpen,
  isLoading,
  plan,
  defaultVehicleId,
  onClose,
  onSubmit,
}: PlanModalProps) {
  const { t } = useTranslation();
  // The origin locks once the journal owns it. Querying without a plan id
  // would list the whole journal, so the check only runs while editing.
  const { data: linked } = useMaintenanceRecords(
    { planId: plan?.id ?? 'none', limit: 1 },
    { enabled: isOpen && plan !== null }
  );

  const [vehicleId, setVehicleId] = useState('');
  const [name, setName] = useState('');
  const [clocks, setClocks] = useState<PlanClockValues>(EMPTY_CLOCKS);
  const [notes, setNotes] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  // Reopening on a different plan has to reload the fields; the modal stays
  // mounted, so nothing else would.
  useEffect(() => {
    if (!isOpen) return;
    setVehicleId(plan?.vehicleId ?? defaultVehicleId ?? '');
    setName(plan?.name ?? '');
    setClocks(clocksOf(plan));
    setNotes(plan?.notes ?? '');
    setIsEnabled(plan?.isEnabled ?? true);
  }, [isOpen, plan, defaultVehicleId]);

  if (!isOpen) return null;

  // Locked until the journal answers: an edit saved before it does must not
  // carry an origin the backend would refuse.
  const hasRecords = plan !== null && (linked === undefined || linked.data.length > 0);
  const isValid = name.trim().length > 0 && (plan !== null || vehicleId.length > 0);
  // The typed fields only: they are what a stray click outside would cost.
  const isDirty = name !== (plan?.name ?? '') || notes !== (plan?.notes ?? '');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    await onSubmit({
      vehicleId: plan?.vehicleId ?? vehicleId,
      name: name.trim(),
      intervalKm: numberOrNull(clocks.km),
      intervalHours: numberOrNull(clocks.hours),
      intervalDays: numberOrNull(clocks.days),
      leadKm: numberOrNull(clocks.leadKm),
      leadHours: numberOrNull(clocks.leadHours),
      leadDays: numberOrNull(clocks.leadDays),
      ...originPatch(plan, clocks, hasRecords),
      notes: notes.trim() === '' ? null : notes.trim(),
      isEnabled,
    });
  };

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} dirty={isDirty} className="max-w-md">
      <form onSubmit={submit} className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 className="font-semibold text-base text-foreground">
            {plan ? t('maintenance.editPlan') : t('maintenance.newPlan')}
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">{t('maintenance.planHint')}</p>
        </div>

        {!plan && <PlanVehicleSelect value={vehicleId} onChange={setVehicleId} enabled={isOpen} />}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="plan-name">{t('maintenance.service')}</Label>
          <Input
            id="plan-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('maintenance.namePlaceholder')}
            autoFocus
            required
          />
        </div>

        <PlanClocks values={clocks} onChange={setClocks} originLocked={hasRecords} />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="plan-notes">{t('maintenance.planNotes')}</Label>
          <textarea
            id="plan-notes"
            className={TEXTAREA_CONTROL}
            rows={2}
            value={notes}
            placeholder={t('maintenance.planNotesPlaceholder')}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <label
          htmlFor="plan-enabled"
          className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm"
        >
          <Switch id="plan-enabled" checked={isEnabled} onCheckedChange={setIsEnabled} />
          {t('maintenance.planEnabled')}
        </label>

        <ModalFooter>
          <Button
            type="button"
            variant="ghost"
            className="min-h-[44px]"
            onClick={onClose}
            disabled={isLoading}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" className="min-h-[44px]" disabled={isLoading || !isValid}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </ModalFooter>
      </form>
    </ModalShell>
  );
}
