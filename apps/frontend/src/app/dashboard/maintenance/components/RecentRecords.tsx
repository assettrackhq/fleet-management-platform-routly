import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Button, Card, CardHeader, CardTitle, EmptyState } from '@/components/ui';
import type { MaintenanceSummary } from '@/lib/api';
import { DATE_NUMERIC, formatDateTime, formatNumber } from '@/lib/locale';

interface RecentRecordsProps {
  records: MaintenanceSummary['recent'];
  onOpenJournal: () => void;
}

/** The summary's latest journal rows, each naming its vehicle as a chip. */
export function RecentRecords({ records, onOpenJournal }: RecentRecordsProps) {
  const { t } = useTranslation();
  return (
    <Card className="gap-0">
      <CardHeader>
        <CardTitle className="text-sm">{t('maintenance.recentTitle')}</CardTitle>
      </CardHeader>
      {records.length === 0 ? (
        <EmptyState title={t('maintenance.noHistory')} />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {records.map((record) => (
            <li key={record.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-medium text-sm">{record.name}</p>
                <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
                  {record.vehicle ? (
                    <RelatedChip
                      type="vehicle"
                      id={record.vehicleId}
                      label={record.vehicle.name || record.vehicle.plateNumber}
                    />
                  ) : (
                    <span>—</span>
                  )}
                  <span className="shrink-0">
                    {formatDateTime(new Date(record.performedAt), DATE_NUMERIC)}
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-xs">
                {record.cost === null
                  ? '—'
                  : `${formatNumber(Number(record.cost), { maximumFractionDigits: 2 })} ${record.currency}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-border p-2">
        <Button variant="ghost" size="sm" className="min-h-[44px] w-full" onClick={onOpenJournal}>
          {t('maintenance.viewAll')}
        </Button>
      </div>
    </Card>
  );
}
