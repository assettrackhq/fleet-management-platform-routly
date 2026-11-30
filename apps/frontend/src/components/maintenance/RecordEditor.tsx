import type { ParseKeys } from 'i18next';
import { Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Label, TEXTAREA_CONTROL } from '@/components/ui';
import type { MaintenancePlanView, MaintenanceRecordView } from '@/lib/api';
import { ItemsEditor } from './ItemsEditor';
import { RecordAttachments } from './RecordAttachments';
import { RecordBasics } from './RecordBasics';
import { RecordMoney } from './RecordMoney';
import { fromPreset, fromRecord, type RecordPreset } from './recordForm';
import { itemsTotal, type RecordForm, type RecordItemForm, recordFormSchema } from './schemas';

interface RecordEditorProps {
  /** The row being edited; null starts from the preset. */
  record: MaintenanceRecordView | null;
  preset: RecordPreset | null;
  plans: MaintenancePlanView[];
  isSaving?: boolean;
  onCancel: () => void;
  onSubmit: (form: RecordForm) => Promise<void>;
}

/**
 * The journal row form, drawn inside the record panel: Home of an existing
 * row, or the panel a new row and a plan completion open in. The total is
 * live from the rows; the hand total is only editable when there are none.
 * The form starts from its inputs once — the caller keys it per record.
 */
export function RecordEditor({
  record,
  preset,
  plans,
  isSaving,
  onCancel,
  onSubmit,
}: RecordEditorProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<RecordForm | null>(() =>
    record ? fromRecord(record) : preset ? fromPreset(preset) : null
  );
  const [error, setError] = useState<string | null>(null);
  const total = useMemo(() => itemsTotal(form?.items ?? []), [form?.items]);

  if (!form) return null;

  const set = <K extends keyof RecordForm>(key: K, value: RecordForm[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  const setItems = (items: RecordItemForm[]) => set('items', items);
  // A completion arrives with its vehicle already chosen; a blank row leaves the choice open.
  const lockedVehicle = record !== null || (preset !== null && preset.vehicleId !== '');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = recordFormSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError(null);
    await onSubmit(parsed.data);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 px-5 py-4">
      <RecordBasics form={form} onField={set} plans={plans} lockedVehicle={lockedVehicle} />

      <ItemsEditor items={form.items} onChange={setItems} />

      <RecordMoney
        currency={form.currency}
        onCurrency={(currency) => set('currency', currency)}
        manualCost={form.manualCost}
        onManualCost={(manualCost) => set('manualCost', manualCost)}
        hasItems={form.items.length > 0}
        liveTotal={total}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="record-notes">{t('maintenance.planNotes')}</Label>
        <textarea
          id="record-notes"
          className={TEXTAREA_CONTROL}
          rows={2}
          value={form.notes ?? ''}
          placeholder={t('maintenance.notesPlaceholder')}
          onChange={(e) => set('notes', e.target.value === '' ? null : e.target.value)}
        />
      </div>

      {record && <RecordAttachments key={record.id} record={record} />}

      {error && (
        <p className="text-error text-sm" role="alert">
          {t(error as ParseKeys)}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="ghost"
          className="min-h-[44px]"
          onClick={onCancel}
          disabled={isSaving}
        >
          {t('common.cancel')}
        </Button>
        <Button type="submit" className="min-h-[44px]" disabled={isSaving}>
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}
