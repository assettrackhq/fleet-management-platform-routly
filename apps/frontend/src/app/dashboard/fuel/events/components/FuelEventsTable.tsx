import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import {
  Card,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import type { FuelEventRow } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { parseDate } from '@/lib/formatters';
import { formatDateTime, formatNumber } from '@/lib/locale';

const TIMESTAMP: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
};

function formatTimestamp(value: string) {
  const date = parseDate(value);
  return date ? formatDateTime(date, TIMESTAMP) : value;
}

interface FuelEventsTableProps {
  rows: FuelEventRow[];
}

export function FuelEventsTable({ rows }: FuelEventsTableProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  if (!rows.length) {
    return (
      <Card className="gap-0">
        <EmptyState title={t('fuel.noEvents')} />
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0 md:flex md:min-h-0 md:flex-1">
      <div className="shrink-0 border-b border-border p-4">
        <h3 className="text-lg font-semibold text-foreground">{t('fuel.eventsTitle')}</h3>
      </div>
      <Table stickyHeader containerClassName="md:min-h-0 md:flex-1">
        <TableHeader>
          <TableRow>
            <TableHead className="text-left font-medium">{t('common.time')}</TableHead>
            <TableHead className="text-left font-medium">{t('common.vehicle')}</TableHead>
            <TableHead className="text-left font-medium">{t('common.driver')}</TableHead>
            <TableHead className="text-left font-medium">{t('common.type')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.volume')}</TableHead>
            <TableHead className="text-right font-medium">{t('reports.location')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} className="hover:bg-secondary/30">
              <TableCell className="text-foreground">
                {/* The fill's own page opens on its replay: the minutes around it. */}
                <Link
                  to="/dashboard/events/$id"
                  params={{ id: row.id }}
                  className="text-foreground underline-offset-4 hover:text-accent hover:underline"
                >
                  {formatTimestamp(row.timestamp)}
                </Link>
              </TableCell>
              <TableCell>
                <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicleName} />
              </TableCell>
              <TableCell className="text-muted-foreground">{row.driverName ?? '—'}</TableCell>
              <TableCell className="text-muted-foreground">{eventLabel(row.type)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {row.volume !== null && row.volume !== undefined
                  ? formatNumber(row.volume, { maximumFractionDigits: 1 })
                  : '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {row.lat !== null &&
                row.lat !== undefined &&
                row.lon !== null &&
                row.lon !== undefined
                  ? `${row.lat.toFixed(4)}, ${row.lon.toFixed(4)}`
                  : '—'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
