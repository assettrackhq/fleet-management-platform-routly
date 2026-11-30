import { Check, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RecordFields, type RecordSection } from '@/components/records';
import { Button } from '@/components/ui';
import { useUpdateMaintenanceRecord } from '@/hooks';
import type { MaintenancePlanView, MaintenanceRecordView } from '@/lib/api';
import { RecordEditor } from './RecordEditor';
import type { RecordForm } from './schemas';

export interface RecordEditing {
  canEdit: boolean;
  plans: MaintenancePlanView[];
  isSaving: boolean;
  /** Resolves true once saved, which closes the form. */
  onSave: (record: MaintenanceRecordView, form: RecordForm) => Promise<boolean>;
}

interface MaintenanceRecordHomeProps extends RecordEditing {
  record: MaintenanceRecordView;
  sections: RecordSection[];
}

/**
 * A journal row's Home: its fields, and in their place the row's form once
 * the reader asks to edit.
 */
export function MaintenanceRecordHome({
  record,
  sections,
  canEdit,
  plans,
  isSaving,
  onSave,
}: MaintenanceRecordHomeProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const update = useUpdateMaintenanceRecord();
  const resolve = async () => {
    try {
      await update.mutateAsync({ id: record.id, input: { status: 'COMPLETED' } });
      toast.success(t('maintenance.recordResolved'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('maintenance.recordSaveFailed'));
    }
  };

  if (editing) {
    return (
      <RecordEditor
        key={record.id}
        record={record}
        preset={null}
        plans={plans}
        isSaving={isSaving}
        onCancel={() => setEditing(false)}
        onSubmit={async (form) => {
          if (await onSave(record, form)) setEditing(false);
        }}
      />
    );
  }

  return (
    <>
      {canEdit && (
        <div className="flex flex-wrap justify-end gap-2 px-5 pt-3">
          {record.status === 'DETECTED' && (
            <Button
              className="min-h-[44px]"
              disabled={update.isPending}
              onClick={() => void resolve()}
            >
              <Check className="h-4 w-4" />
              {t('maintenance.recordResolve')}
            </Button>
          )}
          <Button variant="outline" className="min-h-[44px]" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" />
            {t('maintenance.recordEdit')}
          </Button>
        </div>
      )}
      <RecordFields sections={sections} />
    </>
  );
}
