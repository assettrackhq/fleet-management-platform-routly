import { ModalShell } from '@routly/ui';
import { useTranslation } from 'react-i18next';
import type { MaintenanceTemplateView, TemplateApplyInput, TemplateApplyResult } from '@/lib/api';
import { BulkDialogFooter } from './BulkDialogFooter';
import { BulkResult } from './BulkResult';
import { BulkVehiclePicker } from './BulkVehiclePicker';
import { useBulkVehicleSelection } from './useBulkVehicleSelection';

interface TemplateApplyDialogProps {
  isOpen: boolean;
  isLoading?: boolean;
  template: MaintenanceTemplateView | null;
  /** The last answer, kept on screen until the dialog closes. */
  result: TemplateApplyResult | null;
  onClose: () => void;
  onSubmit: (input: TemplateApplyInput) => Promise<void>;
}

/**
 * Stamp plans from a template: a group, a search, or hand-picked machines.
 * Partial success is normal — a trailer cannot take engine hours — so the
 * answer names what was created and what failed per vehicle.
 */
export function TemplateApplyDialog({
  isOpen,
  isLoading,
  template,
  result,
  onClose,
  onSubmit,
}: TemplateApplyDialogProps) {
  const { t } = useTranslation();
  const { groupId, inGroup, vehicleIds, pickerProps } = useBulkVehicleSelection(isOpen);

  if (!isOpen || !template) return null;

  // A group when one is chosen — the backend expands it — otherwise the
  // explicit selection. Without either, the template's own group applies.
  const isValid = inGroup || vehicleIds.length > 0 || !!template.groupId;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    if (inGroup) await onSubmit({ groupId });
    else if (vehicleIds.length > 0) await onSubmit({ vehicleIds });
    else await onSubmit({});
  };

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} className="max-w-md">
      <form onSubmit={submit} className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 className="font-semibold text-base text-foreground">
            {t('maintenance.applyTitle', { name: template.name })}
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">{t('maintenance.applyHint')}</p>
        </div>

        <BulkVehiclePicker {...pickerProps} />

        {result && <BulkResult result={result} />}

        <BulkDialogFooter
          isLoading={isLoading}
          isValid={isValid}
          submitLabel={t('maintenance.applyTemplate')}
          onClose={onClose}
        />
      </form>
    </ModalShell>
  );
}
