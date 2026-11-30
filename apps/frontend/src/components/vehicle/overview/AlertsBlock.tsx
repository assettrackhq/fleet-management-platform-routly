import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useAlerts, useUpdateAlertStatus } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import { alertTypeIcon, SEVERITY_TONE } from '@/lib/alertTone';
import { formatTimeAgo } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { BlockCard } from './BlockCard';

interface AlertsBlockProps {
  vehicleId: string;
  onOpenAll?: () => void;
}

/**
 * The latest alerts on this vehicle. An unread one is marked the way the alerts
 * screen marks it, and can be read from here.
 */
export function AlertsBlock({ vehicleId, onOpenAll }: AlertsBlockProps) {
  const { t } = useTranslation();
  const now = new Date(useNow());
  const { data, isLoading } = useAlerts({ vehicleId, limit: 8 });
  const update = useUpdateAlertStatus();
  const alerts = data?.alerts ?? [];

  const markRead = (id: string) =>
    update.mutate(
      { id, status: 'ACKNOWLEDGED' },
      { onError: () => toast.error(t('vehiclePage.alerts.readFailed')) }
    );

  return (
    <BlockCard
      title={t('vehiclePage.alerts.title')}
      aside={
        onOpenAll ? (
          <Button variant="link" size="sm" onClick={onOpenAll}>
            {t('vehiclePage.all')}
          </Button>
        ) : null
      }
    >
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {isLoading ? t('common.loading') : t('vehiclePage.alerts.empty')}
        </p>
      ) : (
        <ul className="space-y-1">
          {alerts.map((alert) => {
            const Icon = alertTypeIcon(alert.type);
            const isNew = alert.status === 'NEW';
            return (
              <li key={alert.id} className="flex items-center gap-2 text-sm">
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-md',
                    SEVERITY_TONE[alert.severity].tile
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block truncate',
                      isNew ? 'font-semibold' : 'text-muted-foreground'
                    )}
                  >
                    {alert.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {formatTimeAgo(alert.timestamp, now)} · {alert.message}
                  </span>
                </span>
                {isNew ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => markRead(alert.id)}
                    disabled={update.isPending}
                    aria-label={t('vehiclePage.alerts.markRead')}
                    title={t('vehiclePage.alerts.markRead')}
                  >
                    <Check />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </BlockCard>
  );
}
