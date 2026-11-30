import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import type { DeviceCommandStatus, DeviceCommandView } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

interface CommandHistoryProps {
  commands: DeviceCommandView[];
  isLoading?: boolean;
  onCancel?: (commandId: string) => void;
}

/** Severity, not kind: accepted, waiting, refused. */
const TONE: Record<DeviceCommandStatus, ComponentProps<typeof Badge>['variant']> = {
  SENT: 'warning',
  PENDING: 'warning',
  EXECUTED: 'success',
  FAILED: 'destructive',
  EXPIRED: 'secondary',
  CANCELLED: 'secondary',
};

/**
 * What has been sent to this tracker.
 *
 * The failures are the point. A row saying the gateway refused an engine cut
 * because the vehicle was doing 62 km/h is the answer to a question somebody
 * will ask, and it is not in any other log the operator can reach.
 */
export function CommandHistory({ commands, isLoading, onCancel }: CommandHistoryProps) {
  const { t } = useTranslation();

  if (!isLoading && commands.length === 0) {
    return (
      <Card className="gap-0">
        <EmptyState title={t('commands.noHistory')} className="py-6" />
      </Card>
    );
  }

  return (
    <Card className="gap-2 p-4">
      <h3 className="font-medium text-foreground text-sm">{t('commands.history')}</h3>
      <ul className="flex flex-col divide-y divide-border">
        {commands.map((command) => (
          <li key={command.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium text-foreground text-xs">
                {t(`commands.types.${command.type}` as never)}
              </p>
              <p className="text-muted-foreground text-xs">
                {formatDateTime(new Date(command.createdAt), DATETIME_SECONDS)} · {command.provider}
              </p>
              {command.status === 'SENT' && command.expiresAt && (
                <p className="text-muted-foreground text-xs">
                  {t('commands.expiresAt', {
                    time: formatDateTime(new Date(command.expiresAt), DATETIME_SECONDS),
                  })}
                </p>
              )}
              {command.error && <p className="mt-0.5 text-error text-xs">{command.error}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {command.status === 'SENT' && onCancel && (
                <Button variant="ghost" size="sm" onClick={() => onCancel(command.id)}>
                  {t('commands.cancel')}
                </Button>
              )}
              <Badge variant={TONE[command.status]}>
                {t(`commands.status.${command.status}` as never)}
              </Badge>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
