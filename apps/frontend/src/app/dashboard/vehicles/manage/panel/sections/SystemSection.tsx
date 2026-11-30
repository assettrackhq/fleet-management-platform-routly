import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/lib/locale';
import { ReadOnlyField } from '../fields';
import { ReadOnlySection } from '../PropertySection';
import type { UnitRecord } from '../types';

const when = (value: string | null | undefined) =>
  value ? formatDateTime(new Date(value)) : undefined;

/** When and by whom the unit was made and last changed, and its id. Read-only. */
export function SystemSection({ vehicle }: { vehicle: UnitRecord }) {
  const { t } = useTranslation();
  return (
    <ReadOnlySection id="system" title={t('unitProps.sections.system')}>
      <div className="grid gap-x-3 @lg:grid-cols-2">
        <ReadOnlyField label={t('unitProps.fields.created')} value={when(vehicle.createdAt)} />
        <ReadOnlyField label={t('unitProps.fields.createdBy')} value={vehicle.createdBy} />
        <ReadOnlyField label={t('unitProps.fields.updated')} value={when(vehicle.updatedAt)} />
        <ReadOnlyField
          label={t('unitProps.fields.lastMessage')}
          value={when(vehicle.lastPosition?.timestamp)}
        />
        <ReadOnlyField
          label={t('unitProps.fields.unitId')}
          value={<span className="font-mono text-xs">{vehicle.id}</span>}
          wide
        />
      </div>
    </ReadOnlySection>
  );
}
