import { LoadingState, Pagination } from '@routly/ui';
import type { ReactNode } from 'react';
import type { RecordInfinite, RecordPaging } from './types';

interface RecordTableFooterProps {
  countText: string;
  footerExtra?: ReactNode;
  paging: RecordPaging | RecordInfinite;
  previousLabel: string;
  nextLabel: string;
}

/** The count on the left and whatever paging mode the caller chose on the right. */
export function RecordTableFooter({
  countText,
  footerExtra,
  paging,
  previousLabel,
  nextLabel,
}: RecordTableFooterProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <p className="shrink-0 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
          {countText}
        </p>
        {footerExtra}
      </div>
      {paging.mode === 'pages' ? (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          previousLabel={previousLabel}
          nextLabel={nextLabel}
          onPageChange={paging.onPageChange}
        />
      ) : (
        paging.loadingMore && <LoadingState />
      )}
    </div>
  );
}
