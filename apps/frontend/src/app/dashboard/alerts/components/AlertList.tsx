import { useTranslation } from 'react-i18next';
import { Button, Card, Spinner } from '@/components/ui';
import type { Alert } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { useRowSelection } from '../selection';
import { AlertRow } from './AlertRow';
import { ALERT_ROW } from './alertRowLayout';
import { RowCheckbox } from './RowCheckbox';

interface AlertListProps {
  alerts: Alert[];
  selection: ReturnType<typeof useRowSelection>;
  isBusy: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
}

/** The rows under one header, which scrolls with the page on a phone and inside the card above it. */
export function AlertList({
  alerts,
  selection,
  isBusy,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onAcknowledge,
  onResolve,
}: AlertListProps) {
  const { t } = useTranslation();
  return (
    <Card className="@container gap-0 overflow-hidden py-0 md:flex md:min-h-0 md:flex-1">
      <div
        className={cn(
          ALERT_ROW,
          'border-b border-border bg-muted/40 py-2 text-xs font-medium text-muted-foreground'
        )}
      >
        <RowCheckbox
          className="[grid-area:check]"
          checked={selection.isAllSelected}
          isPartial={selection.isSomeSelected}
          label={t('alerts.selectAll')}
          onChange={selection.toggleAll}
        />
        <span className="[grid-area:main]">
          <span className="@4xl:hidden">{t('alerts.selectAll')}</span>
          <span className="hidden @4xl:inline">{t('alerts.columnAlert')}</span>
        </span>
        <span className="hidden @4xl:block @4xl:[grid-area:vehicle]">{t('common.vehicle')}</span>
        <span className="hidden @4xl:block @4xl:[grid-area:when]">{t('alerts.columnWhen')}</span>
        <span className="hidden @4xl:block @4xl:[grid-area:delivery]">
          {t('alerts.columnDelivery')}
        </span>
      </div>
      <ul className="scrollbar-thin divide-y divide-border md:min-h-0 md:flex-1 md:overflow-y-auto">
        {alerts.map((alert) => (
          <AlertRow
            key={alert.id}
            alert={alert}
            isBusy={isBusy}
            isSelected={selection.has(alert.id)}
            onToggleSelect={selection.toggle}
            onAcknowledge={onAcknowledge}
            onResolve={onResolve}
          />
        ))}
        {hasMore && (
          <li className="flex justify-center p-3">
            <Button variant="ghost" size="sm" onClick={onLoadMore} disabled={isLoadingMore}>
              {isLoadingMore ? <Spinner size="sm" /> : null}
              {t('alerts.loadMore')}
            </Button>
          </li>
        )}
      </ul>
    </Card>
  );
}
