import { useTranslation } from 'react-i18next';
import type { BulkPlanResult } from '@/lib/api';

/**
 * What the bulk run did: created per vehicle, failed per vehicle with the
 * reason — a trailer cannot take engine hours, and that is a normal outcome,
 * not an error page.
 */
interface BulkResultProps {
  /** A template apply also names the vehicles it left alone, already on it. */
  result: BulkPlanResult & { skipped?: ReadonlyArray<{ vehicleId: string }> };
}

export function BulkResult({ result }: BulkResultProps) {
  const { t } = useTranslation();

  return (
    <div
      className="flex flex-col gap-1 rounded-lg border border-border p-3 text-sm"
      aria-live="polite"
    >
      <p className="font-medium">
        {t('maintenance.bulkSummary', {
          created: result.created.length,
          failed: result.failed.length,
        })}
      </p>
      {result.skipped && result.skipped.length > 0 && (
        <p className="text-muted-foreground text-xs">
          {t('maintenance.bulkSkipped', { count: result.skipped.length })}
        </p>
      )}
      {result.failed.map((failure) => (
        <p key={failure.vehicleId} className="text-error text-xs">
          {t('maintenance.bulkFailed', { vehicle: failure.vehicleId, reason: failure.reason })}
        </p>
      ))}
    </div>
  );
}
