import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '@/components/ui';

interface AlertsEmptyProps {
  isFiltered: boolean;
  state: 'open' | 'resolved';
  onClear: () => void;
}

export function AlertsEmpty({ isFiltered, state, onClear }: AlertsEmptyProps) {
  const { t } = useTranslation();

  return (
    <EmptyState
      title={
        isFiltered
          ? t('alerts.emptyFilteredTitle')
          : state === 'open'
            ? t('alerts.emptyOpenTitle')
            : t('alerts.emptyTitle')
      }
      description={
        isFiltered
          ? t('alerts.emptyFilteredHint')
          : state === 'open'
            ? t('alerts.emptyOpenHint')
            : t('alerts.emptyResolvedHint')
      }
      action={
        isFiltered ? (
          <Button variant="outline" onClick={onClear}>
            {t('common.clear')}
          </Button>
        ) : undefined
      }
    />
  );
}
