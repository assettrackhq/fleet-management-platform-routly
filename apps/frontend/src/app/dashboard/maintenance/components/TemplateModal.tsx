import { ModalShell } from '@routly/ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Checkbox,
  Input,
  Label,
  ModalFooter,
  Switch,
  TEXTAREA_CONTROL,
} from '@/components/ui';
import type { MaintenanceTemplateView, TemplateInput, TemplatePatch } from '@/lib/api';
import { PlanClocks, type PlanClockValues } from './PlanClocks';
import { EMPTY_CLOCKS, numberOrNull, text } from './planFields';
import { TemplateGroupSelect } from './TemplateGroupSelect';

interface TemplateModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  /** The template being edited, or null when this is a new one. */
  template: MaintenanceTemplateView | null;
  onClose: () => void;
  onSubmit: (input: TemplateInput | (TemplatePatch & { id: string })) => Promise<void>;
}

/**
 * A reusable service shape. No origin fields: the first interval counts from
 * the moment the template is stamped onto a vehicle, not from a date typed
 * here. On edit, propagation is opt-in — and it only moves plans that still
 * match the template, so a hand-tuned plan keeps its values.
 */
export function TemplateModal({
  isOpen,
  isLoading,
  template,
  onClose,
  onSubmit,
}: TemplateModalProps) {
  const { t } = useTranslation();

  const [name, setName] = useState('');
  const [groupId, setGroupId] = useState('none');
  const [clocks, setClocks] = useState<PlanClockValues>(EMPTY_CLOCKS);
  const [notes, setNotes] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [propagate, setPropagate] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(template?.name ?? '');
    setGroupId(template?.groupId ?? 'none');
    setClocks({
      km: text(template?.intervalKm),
      hours: text(template?.intervalHours),
      days: text(template?.intervalDays),
      leadKm: text(template?.leadKm),
      leadHours: text(template?.leadHours),
      leadDays: text(template?.leadDays),
      lastAt: '',
      lastKm: '',
      lastHours: '',
    });
    setNotes(template?.notes ?? '');
    setIsEnabled(template?.isEnabled ?? true);
    setPropagate(false);
  }, [isOpen, template]);

  if (!isOpen) return null;

  const isValid = name.trim().length > 0;
  // The typed fields only: they are what a stray click outside would cost.
  const isDirty = name !== (template?.name ?? '') || notes !== (template?.notes ?? '');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    const shape = {
      name: name.trim(),
      groupId: groupId === 'none' ? null : groupId,
      intervalKm: numberOrNull(clocks.km),
      intervalHours: numberOrNull(clocks.hours),
      intervalDays: numberOrNull(clocks.days),
      leadKm: numberOrNull(clocks.leadKm),
      leadHours: numberOrNull(clocks.leadHours),
      leadDays: numberOrNull(clocks.leadDays),
      notes: notes.trim() === '' ? null : notes.trim(),
      isEnabled,
    };
    if (template) {
      await onSubmit({ ...shape, id: template.id, ...(propagate ? { propagate: true } : {}) });
    } else {
      await onSubmit(shape);
    }
  };

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} dirty={isDirty} className="max-w-md">
      <form onSubmit={submit} className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 className="font-semibold text-base text-foreground">
            {template ? t('maintenance.editTemplate') : t('maintenance.newTemplate')}
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">{t('maintenance.templateHint')}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="template-name">{t('maintenance.service')}</Label>
          <Input
            id="template-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('maintenance.namePlaceholder')}
            autoFocus
            required
          />
        </div>

        <TemplateGroupSelect value={groupId} onChange={setGroupId} />

        <PlanClocks values={clocks} onChange={setClocks} originLocked={false} withOrigin={false} />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="template-notes">{t('maintenance.planNotes')}</Label>
          <textarea
            id="template-notes"
            className={TEXTAREA_CONTROL}
            rows={2}
            value={notes}
            placeholder={t('maintenance.planNotesPlaceholder')}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <label
          htmlFor="template-enabled"
          className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm"
        >
          <Switch id="template-enabled" checked={isEnabled} onCheckedChange={setIsEnabled} />
          {t('maintenance.planEnabled')}
        </label>

        {template && (
          <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <label
              htmlFor="template-propagate"
              className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm"
            >
              <Checkbox
                id="template-propagate"
                checked={propagate}
                onChange={(e) => setPropagate(e.target.checked)}
              />
              {t('maintenance.propagate')}
            </label>
            <p className="text-muted-foreground text-xs">{t('maintenance.propagateHint')}</p>
          </div>
        )}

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
