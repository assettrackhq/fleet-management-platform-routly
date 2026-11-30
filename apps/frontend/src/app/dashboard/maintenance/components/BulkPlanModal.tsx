import { ModalShell } from '@routly/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Label, Switch, TEXTAREA_CONTROL } from '@/components/ui';
import type { BulkPlanInput, BulkPlanResult } from '@/lib/api';
import { BulkDialogFooter } from './BulkDialogFooter';
import { BulkResult } from './BulkResult';
import { BulkVehiclePicker } from './BulkVehiclePicker';
import { numberOrNull } from './planFields';
import { useBulkVehicleSelection } from './useBulkVehicleSelection';

interface BulkPlanModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  /** The last answer, kept on screen until the modal closes. */
  result: BulkPlanResult | null;
  onClose: () => void;
  onSubmit: (input: BulkPlanInput) => Promise<void>;
}

/**
 * One plan shape for many vehicles: a group, a search, or both. Partial
 * success is the normal outcome — a trailer cannot take engine hours — so
 * the answer names what was created and what failed per vehicle.
 */
export function BulkPlanModal({
  isOpen,
  isLoading,
  result,
  onClose,
  onSubmit,
}: BulkPlanModalProps) {
  const { t } = useTranslation();
  const { groupId, inGroup, vehicleIds, pickerProps } = useBulkVehicleSelection(isOpen);

  const [name, setName] = useState('');
  const [km, setKm] = useState('');
  const [hours, setHours] = useState('');
  const [days, setDays] = useState('');
  const [notes, setNotes] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  if (!isOpen) return null;

  const isValid = name.trim().length > 0 && vehicleIds.length > 0;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    const shape = {
      name: name.trim(),
      notes: notes.trim() === '' ? null : notes.trim(),
      intervalKm: numberOrNull(km),
      intervalHours: numberOrNull(hours),
      intervalDays: numberOrNull(days),
      isEnabled,
    };
    await onSubmit(inGroup ? { ...shape, groupId } : { ...shape, vehicleIds });
  };

  return (
    <ModalShell
      onClose={onClose}
      isBusy={isLoading}
      // Not once the answer is shown: by then the typed plan has been sent.
      dirty={!result && (name !== '' || notes !== '')}
      className="max-w-md"
    >
      <form onSubmit={submit} className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 className="font-semibold text-base text-foreground">{t('maintenance.bulkTitle')}</h2>
          <p className="mt-1 text-muted-foreground text-xs">{t('maintenance.bulkHint')}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bulk-name">{t('maintenance.service')}</Label>
          <Input
            id="bulk-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('maintenance.namePlaceholder')}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-km">{t('maintenance.everyKm')}</Label>
            <Input
              id="bulk-km"
              type="number"
              min={1}
              value={km}
              onChange={(e) => setKm(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-hours">{t('maintenance.everyHours')}</Label>
            <Input
              id="bulk-hours"
              type="number"
              min={1}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-days">{t('maintenance.everyDays')}</Label>
            <Input
              id="bulk-days"
              type="number"
              min={1}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bulk-notes">{t('maintenance.planNotes')}</Label>
          <textarea
            id="bulk-notes"
            className={TEXTAREA_CONTROL}
            rows={2}
            value={notes}
            placeholder={t('maintenance.planNotesPlaceholder')}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <BulkVehiclePicker {...pickerProps} />

        <label
          htmlFor="bulk-enabled"
          className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm"
        >
          <Switch id="bulk-enabled" checked={isEnabled} onCheckedChange={setIsEnabled} />
          {t('maintenance.planEnabled')}
        </label>

        {result && <BulkResult result={result} />}

        <BulkDialogFooter
          isLoading={isLoading}
          isValid={isValid}
          submitLabel={t('common.save')}
          onClose={onClose}
        />
      </form>
    </ModalShell>
  );
}
