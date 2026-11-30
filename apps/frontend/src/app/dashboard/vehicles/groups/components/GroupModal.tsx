import { ModalShell } from '@routly/ui';
import { X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { TripDetectionForm } from '@/components/trip-detection/TripDetectionForm';
import { Button, LoadingState } from '@/components/ui';
import type { GroupFormData } from '@/components/vehicles/validation';
import { useRole } from '@/hooks';
import type { GroupResponse } from '@/lib/api/groups';
import { GroupForm } from './GroupForm';

interface GroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** An existing group is being edited; its details may still be loading. */
  isEditing?: boolean;
  group?: GroupResponse;
  onSubmit: (data: GroupFormData) => Promise<void>;
  isLoading?: boolean;
}

export function GroupModal({
  isOpen,
  onClose,
  isEditing = false,
  group,
  onSubmit,
  isLoading,
}: GroupModalProps) {
  const { t } = useTranslation();
  const { isAdmin } = useRole();
  const titleId = useId();

  if (!isOpen) return null;

  return (
    <ModalShell
      onClose={onClose}
      isBusy={isLoading}
      labelledBy={titleId}
      className={isEditing ? 'max-w-2xl' : 'max-w-md'}
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 id={titleId} className="text-lg font-semibold text-foreground">
          {isEditing ? t('vehicles.editGroup') : t('vehicles.newGroup')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={isLoading}
          aria-label={t('common.closeModal')}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

      <div className="max-h-[80vh] overflow-y-auto px-6 py-4">
        {/* The form takes its values once, on mount: an edit waits for the group, and a
            different group remounts it (#198). */}
        {isEditing && !group ? (
          <LoadingState label={t('common.loading')} className="min-h-40" />
        ) : (
          <GroupForm
            key={group?.id ?? 'new'}
            group={group}
            onSubmit={onSubmit}
            onCancel={onClose}
            isLoading={isLoading}
          />
        )}
        {/* Trip detection for the group's units (#115), saved on its own. */}
        {group ? (
          <section className="mt-6 border-t border-border pt-4" aria-labelledby="group-trips">
            <h3 id="group-trips" className="mb-2 text-sm font-semibold text-foreground">
              {t('analysisSettings.trip.title')}
            </h3>
            <TripDetectionForm target={{ scope: 'GROUP', groupId: group.id }} canEdit={isAdmin} />
          </section>
        ) : null}
      </div>
    </ModalShell>
  );
}
