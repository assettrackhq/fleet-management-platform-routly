import { Badge } from '@routly/ui';
import { useTranslation } from 'react-i18next';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { useUpdateVehicle, useVehicle } from '@/hooks';
import { PropertySections } from './PropertySections';
import type { UnitRecord, UnitRow } from './types';
import { UnitIcon } from './UnitIcon';

/**
 * The record panel for one unit: its properties as Home, then History and
 * Notes. The list row draws it at once; the detail, when it lands, adds who
 * created it, the tracker and — for an admin — the tracker password.
 *
 * Every section save is a PATCH, which the API writes to AuditLog, so the
 * change shows on the History tab beside it.
 */
export function useUnitPanel(
  recordId: string | null,
  rows: UnitRow[]
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const { data: detail, isLoading } = useVehicle(recordId ?? undefined);
  const update = useUpdateVehicle();
  const row = rows.find((candidate) => candidate.id === recordId);
  const vehicle = (detail ?? row) as UnitRecord | undefined;

  if (!recordId) return { descriptor: null, isLoading: false };

  const tabs = [
    {
      id: 'timeline',
      label: t('records.timelineTitle'),
      render: () => <RecordTimeline type="vehicle" id={recordId} />,
    },
    {
      id: 'notes',
      label: t('records.notesTitle'),
      render: () => <RecordNotes type="vehicle" id={recordId} />,
    },
  ];

  if (!vehicle) {
    return {
      descriptor: {
        icon: <UnitIcon className="size-5" />,
        title: isLoading ? t('common.loading') : t('records.notFound'),
        record: { type: 'vehicle', id: recordId },
        sections: isLoading
          ? []
          : [
              {
                title: t('records.notFound'),
                fields: [{ label: '', value: t('records.notFoundHint') }],
              },
            ],
        tabs,
      },
      isLoading,
    };
  }

  const save = (data: Parameters<typeof update.mutateAsync>[0]['data']) =>
    update.mutateAsync({ id: vehicle.id, data });

  return {
    descriptor: {
      icon: <UnitIcon icon={vehicle.icon} assetClass={vehicle.assetClass} className="size-5" />,
      title: vehicle.name,
      subtitle: vehicle.plateNumber,
      badge: vehicle.isActive ? undefined : (
        <Badge variant="outline">{t('unitProps.filters.inactive')}</Badge>
      ),
      record: { type: 'vehicle', id: vehicle.id },
      sections: [],
      home: () => <PropertySections vehicle={vehicle} save={save} />,
      tabs,
    },
    isLoading: false,
  };
}
