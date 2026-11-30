import { Switch } from '@routly/ui';
import { KeyRound, Loader2, Pencil, ScrollText, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import {
  Button,
  Card,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import type { WebhookSubscriptionView } from '@/lib/api';

interface WebhookTableProps {
  webhooks: WebhookSubscriptionView[];
  isLoading?: boolean;
  /** The list did not load: say so, rather than "no webhooks". */
  hasFailed: boolean;
  onRetry: () => void;
  togglingId?: string | null;
  testingId?: string | null;
  rotatingId?: string | null;
  onToggle: (webhook: WebhookSubscriptionView) => void;
  onEdit: (webhook: WebhookSubscriptionView) => void;
  onDelete: (webhook: WebhookSubscriptionView) => void;
  onTest: (webhook: WebhookSubscriptionView) => void;
  onRotate: (webhook: WebhookSubscriptionView) => void;
  onViewDeliveries: (webhook: WebhookSubscriptionView) => void;
}

/** No filter means every event, which is the one case that needs a word. */
function filterSummary(filters: string[], allEvents: string): string {
  if (filters.length === 0) return allEvents;
  if (filters.length <= 2) return filters.join(', ');
  return `${filters.slice(0, 2).join(', ')} +${filters.length - 2}`;
}

export function WebhookTable({
  webhooks,
  isLoading,
  hasFailed,
  onRetry,
  togglingId,
  testingId,
  rotatingId,
  onToggle,
  onEdit,
  onDelete,
  onTest,
  onRotate,
  onViewDeliveries,
}: WebhookTableProps) {
  const { t } = useTranslation();
  if (hasFailed) {
    return (
      <Card className="gap-0">
        <ListError onRetry={onRetry} />
      </Card>
    );
  }
  if (!isLoading && webhooks.length === 0) {
    return (
      <Card className="gap-0">
        <EmptyState icon={Send} title={t('admin.noWebhooks')} />
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden md:flex md:min-h-0 md:flex-1">
      <Table stickyHeader stackBelow="lg" containerClassName="md:min-h-0 md:flex-1">
        <TableHeader>
          <TableRow className="border-b border-border bg-muted/50">
            <TableHead className="text-left text-xs font-medium text-muted-foreground">
              {t('admin.enabled')}
            </TableHead>
            <TableHead className="text-left text-xs font-medium text-muted-foreground">
              URL
            </TableHead>
            <TableHead className="text-left text-xs font-medium text-muted-foreground">
              {t('common.events')}
            </TableHead>
            <TableHead className="text-left text-xs font-medium text-muted-foreground">
              {t('admin.secret')}
            </TableHead>
            <TableHead className="text-right text-xs font-medium text-muted-foreground">
              {t('common.actions')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {webhooks.map((wh) => (
            <TableRow
              key={wh.id}
              className="border-b border-border last:border-b-0 hover:bg-muted/30"
            >
              <TableCell>
                <Switch
                  checked={wh.isEnabled}
                  disabled={togglingId === wh.id}
                  onCheckedChange={() => onToggle(wh)}
                  aria-label={t('admin.toggleEnabled')}
                  // The track stays 36×20; a transparent border makes the box 44×44.
                  className="box-content h-4 w-8 border-x-4 border-y-12 border-transparent bg-clip-padding"
                />
              </TableCell>
              <TableCell className="max-w-xs truncate font-medium text-foreground" title={wh.url}>
                {wh.url}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {filterSummary(wh.eventTypeFilters, t('common.allEvents'))}
              </TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {wh.secretMasked}
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onTest(wh)}
                    disabled={testingId === wh.id}
                    aria-label={t('admin.sendTest')}
                    title={t('admin.sendTestPing')}
                  >
                    {testingId === wh.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onViewDeliveries(wh)}
                    aria-label={t('admin.viewDeliveries')}
                    title={t('admin.deliveryLog')}
                  >
                    <ScrollText className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onRotate(wh)}
                    disabled={rotatingId === wh.id}
                    aria-label={t('admin.rotateSecret')}
                    title={t('admin.rotateSecret')}
                  >
                    {rotatingId === wh.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(wh)}
                    aria-label={t('common.edit')}
                    title={t('common.edit')}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon"
                    onClick={() => onDelete(wh)}
                    aria-label={t('common.delete')}
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
