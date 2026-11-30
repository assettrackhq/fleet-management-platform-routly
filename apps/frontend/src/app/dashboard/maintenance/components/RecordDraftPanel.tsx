import { SidePanel } from '@routly/ui';
import { X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordEditor } from '@/components/maintenance/RecordEditor';
import type { RecordPreset } from '@/components/maintenance/recordForm';
import type { RecordForm } from '@/components/maintenance/schemas';
import { Button } from '@/components/ui';
import type { MaintenancePlanView } from '@/lib/api';

interface RecordDraftPanelProps {
  preset: RecordPreset;
  plans: MaintenancePlanView[];
  isSaving?: boolean;
  onClose: () => void;
  onSubmit: (form: RecordForm) => Promise<void>;
}

/**
 * A journal row that does not exist yet — logged by hand, or a plan being
 * completed — in the record panel's frame rather than a centred dialog. It
 * opens from any tab, so above `lg` it docks over the right edge instead of
 * taking a place beside a table that may not be on screen.
 */
export function RecordDraftPanel({
  preset,
  plans,
  isSaving,
  onClose,
  onSubmit,
}: RecordDraftPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <SidePanel
      labelledBy={titleId}
      onClose={onClose}
      className="lg:fixed lg:inset-y-4 lg:right-4 lg:z-40 lg:shadow-lg"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-5 py-3">
        <h2 id={titleId} className="truncate text-base font-semibold text-foreground">
          {preset.planId ? preset.name : t('maintenance.recordNew')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          onClick={onClose}
          aria-label={t('records.closePanel')}
        >
          <X className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <RecordEditor
          record={null}
          preset={preset}
          plans={plans}
          isSaving={isSaving}
          onCancel={onClose}
          onSubmit={onSubmit}
        />
      </div>
    </SidePanel>
  );
}
