import { documentState } from '@/lib/expiryStanding';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';

/**
 * A licence date, amber inside the warning window and red once it has passed:
 * the same bands the drivers register and the driver's page use.
 */
export function LicenceExpiry({ expiry, now }: { expiry?: string; now: number }) {
  if (!expiry) return <span className="text-sm text-muted-foreground">—</span>;
  const { standing } = documentState(expiry, new Date(now));
  return (
    <span
      className={cn(
        'text-sm tabular-nums',
        standing === 'expired'
          ? 'text-error'
          : standing === 'expiring'
            ? 'text-warning'
            : 'text-muted-foreground'
      )}
    >
      {formatDateTime(new Date(expiry), DATE_NUMERIC)}
    </span>
  );
}
