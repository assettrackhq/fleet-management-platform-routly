import { Pagination as SharedPagination } from '@routly/ui';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '@/components/ui';
import { formatNumber } from '@/lib/locale';

interface ErrorStateProps {
  /** Defaults to the fleet's heading; a section that is not the fleet names itself. */
  title?: string;
  message?: string;
  onRetry: () => void;
}

/**
 * A failure, drawn the same way an empty list is.
 *
 * It is built on the shared `EmptyState`, so a fleet that fails to load does
 * not look like a different application from a fleet with nothing in it.
 */
export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={AlertCircle}
      title={title ?? t('fleet.loadFailed')}
      description={message || t('fleet.loadFailedHint')}
      action={
        <Button onClick={onRetry}>
          <RefreshCw className="h-4 w-4" />
          {t('fleet.tryAgain')}
        </Button>
      }
    />
  );
}

/**
 * A list whose request failed, with the way to ask again.
 *
 * Never the list's own empty state: "nothing here yet — create one" over a
 * server that did not answer sends a person to recreate what they already have.
 */
export function ListError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return <ErrorState title={t('common.error')} message={t('common.errorHint')} onRetry={onRetry} />;
}

interface PaginationProps {
  page: number;
  totalPages: number;
  totalFiltered: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}

/**
 * The shared pager, with this app's words.
 *
 * It delegates to the shared pager, which prints "Page 2 of 9" once rather than
 * twice — on the left and again between the buttons — and takes its sentences
 * from this app's translations.
 */
export function Pagination({
  page,
  totalPages,
  totalFiltered,
  isLoading,
  onPageChange,
}: PaginationProps) {
  const { t } = useTranslation();

  return (
    <SharedPagination
      page={page}
      totalPages={totalPages}
      summary={t('common.pageSummary', {
        page,
        totalPages,
        total: formatNumber(totalFiltered),
      })}
      previousLabel={t('common.previous')}
      nextLabel={t('common.next')}
      onPageChange={onPageChange}
      isLoading={isLoading}
      className="mt-4"
    />
  );
}
