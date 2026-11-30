import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, ModalFooter } from '@/components/ui';

interface BulkDialogFooterProps {
  isLoading?: boolean;
  isValid: boolean;
  submitLabel: string;
  onClose: () => void;
}

export function BulkDialogFooter({
  isLoading,
  isValid,
  submitLabel,
  onClose,
}: BulkDialogFooterProps) {
  const { t } = useTranslation();
  return (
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
        {submitLabel}
      </Button>
    </ModalFooter>
  );
}
