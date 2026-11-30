import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RecordDescriptor } from '@/components/records';
import { useDriver } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import type { DriverRow } from '../components/driverPivot/types';
import { describeDriver, driverTabs } from './describeDriver';

/**
 * The drivers table's rows as record-shell descriptors, as `useUnitDescriptor`
 * does for units.
 *
 * The panel prefers the table's row, which carries the live half the columns
 * render. A `?record=` for a driver the list does not hold — an inactive one,
 * or a link from elsewhere — falls back to the detail endpoint, which has the
 * roster fields and no current unit. Either way a `?record=` opens a panel: a
 * skeleton while the detail travels, and the record named as missing when it
 * never arrives.
 */
export function useDriverDescriptor(
  recordId: string | null,
  rows: DriverRow[]
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  // The minute clock the table's "since" column reads, so the panel's figure
  // and the row's never disagree; the licence standing rides along.
  const now = useNow();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const { data: detail, isLoading, isError } = useDriver(row || !recordId ? undefined : recordId);

  if (!recordId) return { descriptor: null, isLoading: false };
  if (row) return { descriptor: describeDriver(t, row, now), isLoading: false };
  if (detail) {
    const fromDetail: DriverRow = {
      id: detail.id,
      name: detail.name,
      phone: detail.phone ?? undefined,
      email: detail.email ?? undefined,
      licenseNumber: detail.licenseNumber ?? undefined,
      licenseExpiry: detail.licenseExpiry ?? undefined,
    };
    return { descriptor: describeDriver(t, fromDetail, now), isLoading: false };
  }
  const pending = isLoading && !isError;
  return {
    descriptor: {
      icon: <UserRound className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'driver', id: recordId },
      tabs: driverTabs(t, recordId),
      sections: pending
        ? []
        : [
            {
              title: t('drivers.contact'),
              defaultOpen: true,
              fields: [{ label: t('common.driver'), value: t('records.notFoundHint'), wide: true }],
            },
          ],
    },
    isLoading: pending,
  };
}
