import { MoreHorizontal, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, ModalFooter, ModalShell } from '@/components/ui';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

interface FilterBarProps {
  /** The filter controls. Inline from `md` up; in the Filters sheet on a phone. */
  filters: ReactNode;
  /** Search, kept in the compact row on a phone. Omit when it lives inside `filters`. */
  search?: ReactNode;
  /** How many filters differ from their default: the badge on the phone's Filters button. */
  activeCount?: number;
  /** Puts every filter back; shown in the sheet when given. */
  onReset?: () => void;
  /** Export, columns, sort, bulk actions: at the row's end from `md`, in the ⋯ sheet on a phone. */
  actions?: ReactNode;
  className?: string;
}

type Sheet = 'filters' | 'actions';

/**
 * The toolbar above a list: one row on a wide screen, a compact row on a phone.
 *
 * On a phone a stack of period pickers, selects, search, export and columns
 * pushed the first row of data off the screen. Here the row holds only search,
 * a Filters button (with how many are active) and a ⋯ button; the filters and
 * the other actions open in bottom sheets. Filters apply as they are changed,
 * as they do on a desktop, so the sheet needs only Reset and Done.
 *
 * The filter controls are rendered in one place only: inline or in the sheet,
 * never both, so ids and focus stay unambiguous.
 */
export function FilterBar({
  filters,
  search,
  activeCount = 0,
  onReset,
  actions,
  className,
}: FilterBarProps) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrow();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const titleId = useId();

  if (!isNarrow) {
    return (
      <div className={cn('mb-3 flex flex-wrap items-start gap-2', className)}>
        <div className="min-w-0 flex-1">{filters}</div>
        {search}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    );
  }

  return (
    <div className={cn('mb-3', className)}>
      <div className="flex items-center gap-2">
        {search && <div className="min-w-0 flex-1">{search}</div>}
        <Button
          variant="outline"
          className={cn('min-h-[44px] gap-2', !search && 'flex-1 justify-start')}
          onClick={() => setSheet('filters')}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {t('common.filters.title')}
          {activeCount > 0 && <Badge variant="default">{activeCount}</Badge>}
        </Button>
        {actions && (
          <Button
            variant="outline"
            size="icon"
            className="min-h-[44px] min-w-[44px]"
            aria-label={t('common.filters.more')}
            onClick={() => setSheet('actions')}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        )}
      </div>

      {sheet && (
        <ModalShell onClose={() => setSheet(null)} labelledBy={titleId}>
          <div className="flex flex-col gap-4 p-5">
            <h2 id={titleId} className="font-semibold text-base text-foreground">
              {sheet === 'filters' ? t('common.filters.title') : t('common.filters.more')}
            </h2>
            {sheet === 'filters' ? (
              filters
            ) : (
              <div className="flex flex-col items-stretch gap-2 [&>*]:w-full">{actions}</div>
            )}
            <ModalFooter>
              {sheet === 'filters' && onReset && (
                <Button
                  variant="ghost"
                  className="min-h-[44px]"
                  disabled={activeCount === 0}
                  onClick={onReset}
                >
                  {t('common.reset')}
                </Button>
              )}
              <Button className="min-h-[44px]" onClick={() => setSheet(null)}>
                {t('common.filters.done')}
              </Button>
            </ModalFooter>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
