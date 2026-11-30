import { ErrorState, LoadingState } from '@routly/ui';
import { useTranslation } from 'react-i18next';
import { PageBody, PageShell } from '@/components/ui';

interface RecordQueryStateProps {
  isLoading: boolean;
  error: Error | null;
}

/** A record page before its record arrives: loading, or why it never will. */
export function RecordQueryState({ isLoading, error }: RecordQueryStateProps) {
  const { t } = useTranslation();
  return (
    <PageShell>
      <PageBody>
        {isLoading ? (
          <LoadingState label={t('common.loading')} />
        ) : (
          <ErrorState
            title={t('records.notFound')}
            message={error?.message ?? t('records.notFoundHint')}
          />
        )}
      </PageBody>
    </PageShell>
  );
}
