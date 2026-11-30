import { Check, CheckCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';

/**
 * What to do with the rows that are ticked.
 *
 * Only appears once something is ticked, and sits directly above the table
 * rather than floating over it, so it pushes the rows down instead of covering
 * the last one — the same reasoning as the bottom navigation.
 */

interface AlertBulkBarProps {
  count: number;
  /** Only where NEW rows are ticked. */
  canAcknowledge: boolean;
  /** Nothing to resolve on the resolved list; the bar only clears there. */
  canResolve: boolean;
  isBusy: boolean;
  onAcknowledge: () => void;
  onResolve: () => void;
  onClear: () => void;
}

export function AlertBulkBar({
  count,
  canAcknowledge,
  canResolve,
  isBusy,
  onAcknowledge,
  onResolve,
  onClear,
}: AlertBulkBarProps) {
  const { t } = useTranslation();

  return (
    <div
      // Announced, because the bar is the only feedback that a tick registered
      // for somebody who cannot see it appear.
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
    >
      <span className="text-sm font-medium text-foreground">
        {t('alerts.selectedCount', { count })}
      </span>

      <div className="ms-auto flex flex-wrap items-center gap-2">
        {canAcknowledge && (
          <Button variant="outline" size="sm" disabled={isBusy} onClick={onAcknowledge}>
            <Check className="mr-1 h-4 w-4" />
            {t('alerts.acknowledge')}
          </Button>
        )}
        {canResolve && (
          <Button variant="outline" size="sm" disabled={isBusy} onClick={onResolve}>
            <CheckCheck className="mr-1 h-4 w-4" />
            {t('alerts.resolve')}
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={isBusy} onClick={onClear}>
          <X className="mr-1 h-4 w-4" />
          {t('alerts.clearSelection')}
        </Button>
      </div>
    </div>
  );
}
