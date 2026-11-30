import { Link } from '@tanstack/react-router';
import { Check, CheckCheck, FileSearch } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { alertTypeIcon, SEVERITY_TONE } from '@/lib/alertTone';
import type { Alert } from '@/lib/api';
import { formatTimeAgo } from '@/lib/formatters';
import { formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { ALERT_ROW } from './alertRowLayout';
import { DeliveryIcon } from './DeliveryIcon';
import { RowCheckbox } from './RowCheckbox';

interface AlertRowProps {
  alert: Alert;
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
  isBusy?: boolean;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
}

/**
 * One incident.
 *
 * Acknowledged is a mark on the row, not a place it moves to: a new alert
 * carries an accent edge and a bold title, the way an unread message does, and
 * an acknowledged one says who has it. Both stay on the open list until
 * somebody resolves them.
 *
 * The delivery icons are the point of their column: an alert that fired and
 * reached nobody would be indistinguishable from one that never fired.
 */
export function AlertRow({
  alert,
  onAcknowledge,
  onResolve,
  isBusy,
  isSelected,
  onToggleSelect,
}: AlertRowProps) {
  const { t } = useTranslation();
  const now = new Date(useNow());
  const tone = SEVERITY_TONE[alert.severity];
  const TypeIcon = alertTypeIcon(alert.type);
  const isNew = alert.status === 'NEW';
  const isResolved = alert.status === 'RESOLVED';

  const handledBy = isResolved
    ? t('alerts.resolvedBy', {
        name: alert.acknowledgedByName ?? t('alerts.someone'),
        ago: formatTimeAgo(alert.resolvedAt ?? alert.timestamp, now),
      })
    : !isNew
      ? t('alerts.acknowledgedBy', {
          name: alert.acknowledgedByName ?? t('alerts.someone'),
          ago: formatTimeAgo(alert.acknowledgedAt ?? alert.timestamp, now),
        })
      : null;

  return (
    <li
      className={cn(
        ALERT_ROW,
        'relative transition-colors hover:bg-muted/40',
        isSelected && 'bg-accent/5',
        isNew && 'before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent'
      )}
    >
      <RowCheckbox
        className="[grid-area:check]"
        checked={isSelected}
        label={t('alerts.selectRow', { title: alert.title })}
        onChange={() => onToggleSelect(alert.id)}
      />

      <div className="flex min-w-0 items-start gap-3 [grid-area:main]">
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-md',
            tone.tile,
            isResolved && 'opacity-60'
          )}
        >
          <TypeIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-x-2 gap-y-0.5 @max-md:flex-wrap">
            <p
              className={cn(
                'text-foreground @max-md:line-clamp-2 @md:truncate',
                isNew ? 'font-semibold' : 'font-medium',
                isResolved && 'text-muted-foreground'
              )}
            >
              {alert.title}
            </p>
            <span
              className={cn(
                'shrink-0 rounded-md px-1.5 py-0.5 text-xs leading-none font-medium',
                tone.chip
              )}
            >
              {t(`alerts.severity.${alert.severity}`)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground @max-md:line-clamp-2 @md:truncate">
            {alert.message}
            {handledBy && <span className="hidden @2xl:inline"> · {handledBy}</span>}
          </p>
        </div>
      </div>

      <span
        className="justify-self-end text-sm whitespace-nowrap text-muted-foreground tabular-nums [grid-area:when] @4xl:justify-self-start"
        title={formatDateTime(new Date(alert.timestamp))}
      >
        {formatTimeAgo(alert.timestamp, now)}
      </span>

      {/* One line under the alert when the list is narrow; its own two
          columns when it is wide. */}
      <div className="flex min-w-0 items-center gap-x-3 [grid-area:meta] @max-md:flex-wrap @md:pl-11 @4xl:contents">
        <Link
          to="/dashboard/vehicles/$id"
          params={{ id: alert.vehicleId }}
          className="inline-flex min-w-0 items-center text-sm transition-colors hover:text-accent max-md:min-h-11 max-md:min-w-11 pointer-coarse:min-h-11 @4xl:[grid-area:vehicle]"
        >
          <span className="block text-foreground @max-md:line-clamp-2 @md:truncate">
            {alert.Vehicle.name}
          </span>
          {alert.Vehicle.plateNumber && (
            <span className="hidden truncate text-xs text-muted-foreground @4xl:block">
              {alert.Vehicle.plateNumber}
            </span>
          )}
        </Link>
        <div className="flex shrink-0 items-center gap-1.5 @4xl:[grid-area:delivery]">
          {alert.deliveries.map((delivery) => (
            <DeliveryIcon key={delivery.channel} delivery={delivery} />
          ))}
          {alert.deliveries.length === 0 && (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-0.5 [grid-area:actions]">
        {alert.eventId && (
          <Button variant="ghost" size="icon" asChild>
            <Link
              to="/dashboard/events/$id"
              params={{ id: alert.eventId }}
              aria-label={t('alerts.viewEvent')}
              title={t('alerts.viewEvent')}
            >
              <FileSearch className="size-4" />
            </Link>
          </Button>
        )}
        {isNew && (
          <Button
            variant="ghost"
            size="icon"
            disabled={isBusy}
            onClick={() => onAcknowledge(alert.id)}
            aria-label={t('alerts.acknowledge')}
            title={t('alerts.acknowledge')}
          >
            <Check className="size-4" />
          </Button>
        )}
        {!isResolved && (
          <Button
            variant="ghost"
            size="icon"
            disabled={isBusy}
            onClick={() => onResolve(alert.id)}
            aria-label={t('alerts.resolve')}
            title={t('alerts.resolve')}
            className="hover:text-success"
          >
            <CheckCheck className="size-4" />
          </Button>
        )}
      </div>
    </li>
  );
}
