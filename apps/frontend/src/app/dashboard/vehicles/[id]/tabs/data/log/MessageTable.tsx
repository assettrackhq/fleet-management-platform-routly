import { MapPin } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useMapFocus } from '@/components/vehicle/mapFocus';
import type { VehicleMessage } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime, formatNumber } from '@/lib/locale';

interface MessageTableProps {
  rows: VehicleMessage[];
  params: string[];
  /** A trailer has no ignition, so the column goes. */
  towed: boolean;
}

const TH = 'sticky top-0 z-10 bg-card px-3 py-2 font-medium whitespace-nowrap';
const TD = 'px-3 py-1.5 whitespace-nowrap tabular-nums';
const coordinate = (value: number) => formatNumber(value, { maximumFractionDigits: 5 });

/** The raw log, newest first, with the chosen parameters as extra columns. */
export function MessageTable({ rows, params, towed }: MessageTableProps) {
  const { t } = useTranslation();
  const { setFocus } = useMapFocus();
  // A marked message belongs to this table; leaving it takes the mark off the map.
  useEffect(() => () => setFocus(null), [setFocus]);
  const onOff = (value: boolean | null) =>
    value === null ? '—' : value ? t('common.on') : t('common.off');

  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-muted-foreground">
        <tr className="border-b border-border">
          <th className={TH}>{t('vehiclePage.log.time')}</th>
          <th className={TH}>{t('vehiclePage.log.coordinates')}</th>
          <th className={`${TH} text-right`}>{t('vehiclePage.log.speed')}</th>
          <th className={`${TH} text-right`}>{t('vehiclePage.log.course')}</th>
          {towed ? null : <th className={TH}>{t('vehiclePage.log.ignition')}</th>}
          <th className={`${TH} text-right`}>{t('vehiclePage.log.satellites')}</th>
          {params.map((param) => (
            <th key={param} className={`${TH} text-right font-mono`}>
              {param}
            </th>
          ))}
          <th className={TH}>
            <span className="sr-only">{t('vehiclePage.log.onMap')}</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.timestamp}>
            <td className={TD}>{formatDateTime(new Date(row.timestamp), DATETIME_SECONDS)}</td>
            <td className={`${TD} font-mono text-xs`}>
              {coordinate(row.lat)}, {coordinate(row.lon)}
            </td>
            <td className={`${TD} text-right`}>{formatNumber(row.speed)}</td>
            <td className={`${TD} text-right`}>{formatNumber(row.course)}°</td>
            {towed ? null : <td className={TD}>{onOff(row.ignition)}</td>}
            <td className={`${TD} text-right`}>{row.satellites}</td>
            {params.map((param) => {
              const value = row.params[param];
              return (
                <td key={param} className={`${TD} text-right`}>
                  {typeof value === 'number'
                    ? formatNumber(value, { maximumFractionDigits: 6 })
                    : '—'}
                </td>
              );
            })}
            <td className="px-1 py-0.5">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFocus({ point: { lat: row.lat, lon: row.lon } })}
                aria-label={t('vehiclePage.log.onMap')}
                title={t('vehiclePage.log.onMap')}
              >
                <MapPin />
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
