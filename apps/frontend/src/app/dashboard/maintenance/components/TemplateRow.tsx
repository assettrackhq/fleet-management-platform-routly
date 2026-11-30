import type { TFunction } from 'i18next';
import { Pencil, Play, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '@/components/ui';
import type { MaintenanceTemplateView } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

interface TemplateRowProps {
  template: MaintenanceTemplateView;
  canEdit: boolean;
  onApply: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function intervalsOf(template: MaintenanceTemplateView, t: TFunction) {
  const parts: string[] = [];
  if (template.intervalKm != null)
    parts.push(t('maintenance.unitKm', { amount: formatNumber(template.intervalKm) }));
  if (template.intervalHours != null)
    parts.push(t('maintenance.unitHours', { amount: formatNumber(template.intervalHours) }));
  if (template.intervalDays != null)
    parts.push(t('maintenance.unitDays', { count: template.intervalDays }));
  return parts.length > 0 ? parts.join(' · ') : t('maintenance.noInterval');
}

/** One reusable shape: its name, group and intervals, with stamp/edit/remove. */
export function TemplateRow({ template, canEdit, onApply, onEdit, onDelete }: TemplateRowProps) {
  const { t } = useTranslation();
  return (
    <li className="flex min-h-[44px] flex-wrap items-center gap-2 rounded-lg border border-border p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-foreground">{template.name}</p>
        <p className="truncate text-muted-foreground text-xs">
          {[template.group?.name, intervalsOf(template, t)].filter(Boolean).join(' · ')}
        </p>
      </div>
      {!template.isEnabled && <Badge variant="secondary">{t('common.disabled')}</Badge>}
      {canEdit && (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="min-h-[44px]"
            onClick={onApply}
            aria-label={`${t('maintenance.applyTemplate')}: ${template.name}`}
          >
            <Play className="h-4 w-4" />
            {t('maintenance.applyTemplate')}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-[44px] min-w-[44px]"
            onClick={onEdit}
            aria-label={`${t('maintenance.editTemplate')}: ${template.name}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-[44px] min-w-[44px] text-error"
            onClick={onDelete}
            aria-label={`${t('common.delete')}: ${template.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </li>
  );
}
