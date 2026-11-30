import { ConfirmModal } from '@routly/ui';
import { useTranslation } from 'react-i18next';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  warning?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  confirmDisabled?: boolean;
}

export function DeleteConfirmModal({
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  isLoading,
  ...props
}: DeleteConfirmModalProps) {
  const { t } = useTranslation();

  return (
    <ConfirmModal
      {...props}
      description={message}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      closeLabel={t('common.closeModal')}
      isPending={isLoading}
      variant="destructive"
    />
  );
}
