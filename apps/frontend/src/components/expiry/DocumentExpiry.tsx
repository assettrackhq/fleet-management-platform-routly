import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import { documentState, expiryDay } from '@/lib/expiryStanding';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';

interface DocumentExpiryProps {
  label: string;
  /** ISO date, or null when the fleet never entered one. */
  expiry: string | null | undefined;
}

/**
 * One document date with its standing: red when expired, amber when within
 * 30 days, quiet otherwise. Absent dates render as "not set" — the vehicle
 * API predates the expiry columns, so most rows simply have none yet.
 */
export function DocumentExpiry({ label, expiry }: DocumentExpiryProps) {
  const { t } = useTranslation();
  const state = documentState(expiry);
  const day = expiryDay(expiry);

  return (
    <li className="flex min-h-[44px] items-center justify-between gap-2 text-sm">
      <span className="truncate text-muted-foreground">{label}</span>
      {state.standing === 'unknown' || !day ? (
        <span className="shrink-0 text-muted-foreground text-xs">{t('maintenance.docNotSet')}</span>
      ) : (
        <span className="flex shrink-0 items-center gap-2">
          <span className="tabular-nums">{formatDateTime(day, DATE_NUMERIC)}</span>
          {state.standing === 'expired' && (
            <Badge variant="secondary" className={cn('bg-error/12 text-error')}>
              {t('maintenance.docExpired')}
            </Badge>
          )}
          {state.standing === 'expiring' && (
            <Badge variant="secondary" className={cn('bg-warning/12 text-warning')}>
              {t('maintenance.unitDays', { count: state.daysUntil })}
            </Badge>
          )}
        </span>
      )}
    </li>
  );
}
