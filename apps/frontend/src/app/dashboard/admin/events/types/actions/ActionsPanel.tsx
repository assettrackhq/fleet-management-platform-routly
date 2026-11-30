import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button, DeleteConfirmModal, EmptyState, Spinner } from '@/components/ui';
import {
  useCreateEventAction,
  useDeleteEventAction,
  useEventActions,
  useUpdateEventAction,
} from '@/hooks';
import type { EventAction, EventActionInput } from '@/lib/api';
import { ActionForm } from './ActionForm';
import { channelSummary, scopeSummary } from './actionSummary';

interface ActionsPanelProps {
  eventTypeId: string;
}

/**
 * The Alerts tab of an event type: what happens when it occurs.
 *
 * Detection is tuned elsewhere, in the type's trigger and the analysis
 * profiles; this is delivery, decided per action. An action's changes are
 * audited on the type, so they show on its timeline.
 */
export function ActionsPanel({ eventTypeId }: ActionsPanelProps) {
  const { t } = useTranslation();
  const { data, isLoading } = useEventActions(eventTypeId);
  const create = useCreateEventAction();
  const update = useUpdateEventAction();
  const remove = useDeleteEventAction();
  const [editing, setEditing] = useState<EventAction | 'new' | null>(null);
  const [dropping, setDropping] = useState<EventAction | null>(null);
  const actions = data?.data ?? [];

  const save = async (input: EventActionInput) => {
    try {
      if (editing && editing !== 'new') {
        const { eventTypeId: _fixed, ...changes } = input;
        void _fixed;
        await update.mutateAsync({ id: editing.id, data: changes });
        toast.success(t('alerts.actions.updated'));
      } else {
        await create.mutateAsync(input);
        toast.success(t('alerts.actions.created'));
      }
      setEditing(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('alerts.actions.saveFailed'));
    }
  };

  const drop = async () => {
    if (!dropping) return;
    try {
      await remove.mutateAsync(dropping.id);
      toast.success(t('alerts.actions.deleted'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('common.operationFailed'));
    }
    setDropping(null);
  };

  if (editing) {
    return (
      <ActionForm
        eventTypeId={eventTypeId}
        action={editing === 'new' ? undefined : editing}
        onSave={save}
        onCancel={() => setEditing(null)}
        isSaving={create.isPending || update.isPending}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t('alerts.actions.subtitle')}</p>
        <Button className="min-h-11 shrink-0" onClick={() => setEditing('new')}>
          <Plus className="size-4" />
          {t('alerts.actions.add')}
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : actions.length === 0 ? (
        <EmptyState title={t('alerts.actions.title')} description={t('alerts.actions.empty')} />
      ) : (
        <ul className="space-y-2">
          {actions.map((action) => (
            <li
              key={action.id}
              className="flex items-center gap-2 rounded-md border border-border p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">{action.name}</span>
                  {!action.isEnabled && <Badge variant="secondary">{t('common.disabled')}</Badge>}
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {[scopeSummary(t, action), channelSummary(t, action)].join(' · ')}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                onClick={() => setEditing(action)}
              >
                <Pencil className="size-4" />
                <span className="sr-only">{t('alerts.actions.edit')}</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                onClick={() => setDropping(action)}
              >
                <Trash2 className="size-4 text-error" />
                <span className="sr-only">{t('common.delete')}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <DeleteConfirmModal
        isOpen={dropping !== null}
        onClose={() => setDropping(null)}
        onConfirm={() => void drop()}
        title={t('alerts.actions.deleteTitle')}
        message={t('alerts.actions.deleteConfirm', { name: dropping?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={remove.isPending}
      />
    </div>
  );
}
