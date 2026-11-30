import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useBulkClassifyTrips, useExportTrips } from '@/hooks';
import type { exportTrips, TripType } from '@/lib/api';
import { TripTypeSelect } from './TripTypeSelect';

interface TripBulkBarProps {
  selectedIds: string[];
  onClear: () => void;
  /** The range the export endpoint requires; null disables exporting. */
  range: { from: string; to: string } | null;
  /** The filters, order and visible columns the export follows. */
  exportFilters: Omit<Parameters<typeof exportTrips>[0], 'from' | 'to' | 'tripIds' | 'format'>;
}

/** What the endpoints accept: 100 ids for a classify, 1000 for an export. */
const CLASSIFY_LIMIT = 100;
const EXPORT_LIMIT = 1000;

/**
 * What checked rows do: one type for all of them, or an export of exactly
 * them. Each endpoint fails whole past its cap, so past a cap the button
 * says so instead of sending a call that cannot succeed.
 */
export function TripBulkBar({ selectedIds, onClear, range, exportFilters }: TripBulkBarProps) {
  const { t } = useTranslation();
  const [tripType, setTripType] = useState<TripType>('BUSINESS');
  const classify = useBulkClassifyTrips();
  const exportTrips = useExportTrips();

  const count = selectedIds.length;
  const overLimit = count > CLASSIFY_LIMIT;
  const overExportLimit = count > EXPORT_LIMIT;

  const handleClassify = async () => {
    if (overLimit) return;
    try {
      await classify.mutateAsync({ tripIds: selectedIds, tripType });
      toast.success(t('trips.bulkClassified', { count }));
      onClear();
    } catch {
      toast.error(t('trips.bulkClassifyFailed'));
    }
  };

  const handleExportSelection = async () => {
    if (!range || overExportLimit) return;
    try {
      await exportTrips.mutateAsync({
        ...range,
        ...exportFilters,
        tripIds: selectedIds,
        format: 'csv',
      });
      toast.success(t('trips.exportDone'));
    } catch {
      toast.error(t('trips.exportFailed'));
    }
  };

  if (count === 0) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
      <span className="text-sm text-muted-foreground tabular-nums">
        {t('trips.bulkClassify', { count })}
      </span>
      <TripTypeSelect value={tripType} onChange={setTripType} disabled={classify.isPending} />
      <Button
        size="sm"
        onClick={handleClassify}
        disabled={classify.isPending || overLimit}
        title={overLimit ? t('trips.bulkOverLimit') : undefined}
      >
        {t('common.apply')}
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={handleExportSelection}
        disabled={!range || overExportLimit || exportTrips.isPending}
        title={
          !range
            ? t('trips.selectRange')
            : overExportLimit
              ? t('trips.bulkExportOverLimit')
              : undefined
        }
      >
        <Download className="h-4 w-4" />
        {t('trips.exportSelection')}
      </Button>
      <Button size="sm" variant="ghost" onClick={onClear} aria-label={t('trips.clearSelection')}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
