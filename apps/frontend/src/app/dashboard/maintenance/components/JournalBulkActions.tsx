import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';

interface JournalBulkActionsProps {
  count: number;
  onDelete: () => void;
}

export function JournalBulkActions({ count, onDelete }: JournalBulkActionsProps) {
  const { t } = useTranslation();

  return (
    <>
      <span className="text-muted-foreground text-sm">{t('maintenance.selected', { count })}</span>
      <Button variant="destructive" size="sm" className="min-h-[44px]" onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
        {t('common.delete')}
      </Button>
    </>
  );
}
