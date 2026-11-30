import { MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedControl } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useGeofences } from '@/hooks';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';

type GeofenceMode = 'inside' | 'outside';

interface GeofenceFilterProps {
  value: string[];
  onChange: (value: string[]) => void;
  mode: GeofenceMode;
  onModeChange: (mode: GeofenceMode) => void;
}

const MODES = [
  { value: 'inside' as const, labelKey: 'reports.geofenceInside' },
  { value: 'outside' as const, labelKey: 'reports.geofenceOutside' },
] as const;

/**
 * "Only what happened at a customer site", or "everything that did not".
 *
 * The second half is the one worth having: a stop outside every known place is
 * how an unplanned detour shows up, and no other filter in the builder can ask
 * for it. Picking no geofence leaves the report unfiltered, so the control
 * costs nothing when it is not wanted.
 */
export function GeofenceFilter({ value, onChange, mode, onModeChange }: GeofenceFilterProps) {
  const { t } = useTranslation();
  const localise = useLocalisedOptions();
  const { data, isLoading } = useGeofences({ limit: 200, isActive: true });

  const options = useMemo(
    () =>
      (data?.data ?? []).map((geofence) => ({
        value: geofence.id,
        label: geofence.name,
        description: geofence.description ?? undefined,
      })),
    [data]
  );

  // Nothing to filter by, and a control that can only say "none" is noise.
  if (!isLoading && options.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-foreground">{t('reports.geofenceFilter')}</h3>
        {value.length > 0 && (
          <SegmentedControl options={localise(MODES)} value={mode} onChange={onModeChange} />
        )}
      </div>

      <MultiSelectCombobox
        options={options}
        value={value}
        onChange={onChange}
        isLoading={isLoading}
        icon={<MapPin className="h-4 w-4" />}
        placeholder={t('reports.geofenceAny')}
        searchPlaceholder={t('reports.geofenceSearch')}
        emptyMessage={t('reports.geofenceNone')}
        allSelectedLabel={t('reports.geofenceAll')}
      />
    </div>
  );
}
