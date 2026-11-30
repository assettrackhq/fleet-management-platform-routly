import { LoadingState } from '@routly/ui';
import { RefreshCw, X } from 'lucide-react';
import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { useWebhookDeliveries } from '@/hooks/useWebhooks';
import type { WebhookSubscriptionView } from '@/lib/api';
import { parseDate } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { DeliveryStatusBadge } from './DeliveryStatusBadge';

interface DeliveriesDrawerProps {
  webhook: WebhookSubscriptionView | null;
  onClose: () => void;
}

/** A malformed date reads as a dash; Intl throws a RangeError on an invalid one. */
function formatTimestamp(iso: string | null): string {
  const date = parseDate(iso);
  return date ? formatDateTime(date, DATETIME_SECONDS) : '—';
}

export function DeliveriesDrawer({ webhook, onClose }: DeliveriesDrawerProps) {
  const { t } = useTranslation();
  const { data, isLoading, isFetching, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useWebhookDeliveries(webhook?.id);
  const titleId = useId();

  // The backdrop is hidden from assistive tech, so Escape is the keyboard way
  // out. There was none before: a keyboard user had to find the close button.
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  if (!webhook) return null;
  const deliveries = data ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-overlay/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-2xl h-full border-l shadow-xl flex flex-col gap-0"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-foreground">
              {t('admin.deliveryLog')}
            </h2>
            <p className="text-sm text-muted-foreground truncate" title={webhook.url}>
              {webhook.url}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => refetch()}
              aria-label={t('admin.refreshDeliveries')}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={t('admin.closeDrawer')}
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {isLoading ? (
            <LoadingState label={t('admin.loadingDeliveries')} />
          ) : deliveries.length === 0 ? (
            <EmptyState title={t('admin.noDeliveries')} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/50 sticky top-0">
                  <TableHead className="text-left text-xs font-medium text-muted-foreground">
                    {t('common.status')}
                  </TableHead>
                  <TableHead className="text-left text-xs font-medium text-muted-foreground">
                    {t('admin.code')}
                  </TableHead>
                  <TableHead className="text-left text-xs font-medium text-muted-foreground">
                    {t('admin.attempts')}
                  </TableHead>
                  <TableHead className="text-left text-xs font-medium text-muted-foreground">
                    {t('admin.lastAttempt')}
                  </TableHead>
                  <TableHead className="text-left text-xs font-medium text-muted-foreground">
                    {t('admin.created')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveries.map((d) => (
                  <TableRow
                    key={d.id}
                    className="border-b border-border last:border-b-0 hover:bg-muted/30"
                  >
                    <TableCell>
                      <DeliveryStatusBadge status={d.status} />
                      {d.failureReason && (
                        <p
                          className="mt-1 text-xs text-error max-w-48 truncate"
                          title={d.failureReason}
                        >
                          {d.failureReason}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-foreground">
                      {d.statusCode ?? '—'}
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {d.attemptCount}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {formatTimestamp(d.lastAttemptAt)}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {formatTimestamp(d.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {hasNextPage && (
            <div className="flex justify-center p-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? <Spinner size="sm" /> : null}
                {t('admin.loadMoreDeliveries')}
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
