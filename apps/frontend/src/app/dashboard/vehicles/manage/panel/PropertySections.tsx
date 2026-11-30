import { useTranslation } from 'react-i18next';
import { useRole } from '@/hooks';
import { useCustomFields } from '@/hooks/useCustomFields';
import { AdditionalFieldsSection } from './sections/customFields';
import { DeviceSection } from './sections/device/DeviceSection';
import { FuelSection } from './sections/fuel/FuelSection';
import { GeneralSection } from './sections/GeneralSection';
import { ProfileSection } from './sections/ProfileSection';
import { SystemSection } from './sections/SystemSection';
import { SensorsSection } from './sections/sensors/SensorsSection';
import { TripsSection } from './sections/trips/TripsSection';
import { type SectionProps, sectionAnchor } from './types';

const ORDER = [
  'general',
  'profile',
  'additional',
  'device',
  'sensors',
  'fuel',
  'trips',
  'system',
] as const;

/**
 * The unit's properties as one scrolling column of sections, not tabs, with
 * an index pinned on top that jumps to each. Device is an admin's: it holds
 * the tracker's identifiers, properties and secrets, and is not drawn for
 * anyone else.
 */
export function PropertySections(props: SectionProps) {
  const { t } = useTranslation();
  const { isAdmin, isAtLeast } = useRole();
  const { data: definitions } = useCustomFields();
  const ids = ORDER.filter(
    (id) =>
      (id !== 'device' || isAdmin) &&
      (id !== 'additional' || Boolean(definitions?.length) || isAtLeast('MANAGER'))
  );

  return (
    // Keyed by unit: walking to the next row starts its sections clean.
    <div key={props.vehicle.id} className="@container">
      <nav
        aria-label={t('unitProps.sections.index')}
        className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-border bg-card px-4 py-2"
      >
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            className="min-h-11 shrink-0 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            onClick={() =>
              document
                .getElementById(sectionAnchor(id))
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            {id === 'additional' ? t('customFields.title') : t(`unitProps.sections.${id}`)}
          </button>
        ))}
      </nav>
      <GeneralSection {...props} />
      <ProfileSection {...props} />
      <AdditionalFieldsSection {...props} />
      {isAdmin && <DeviceSection vehicle={props.vehicle} />}
      <SensorsSection vehicle={props.vehicle} />
      <FuelSection {...props} />
      <TripsSection vehicle={props.vehicle} />
      <SystemSection vehicle={props.vehicle} />
    </div>
  );
}
