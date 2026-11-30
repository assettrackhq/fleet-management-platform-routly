import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/ui';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { formatNumber } from '@/lib/locale';
import { FleetMapRows, type FleetMapViewProps, MapCanvas, MobileFleetMap } from './fleetMap';
import { GroupFilter } from './GroupFilter';
import { StateFilter } from './StateFilter';

/** Desktop keeps its rail; phones overlay the same rows on the full-height map. */
export function FleetMapView(props: FleetMapViewProps) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrow();
  if (isNarrow) return <MobileFleetMap {...props} />;
  const {
    vehicles,
    search,
    onSearchChange,
    state,
    onStateChange,
    states,
    group,
    onGroupChange,
    selectedId,
    onSelectVehicle,
    isLoading,
    isTruncated,
    totalCount,
    panel,
  } = props;
  const isFiltered = search.trim() !== '' || state.length > 0 || group !== 'all';

  return (
    <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
      {/* Narrower on a tablet, where 340px of list left the map under half the width. */}
      <aside className="flex w-full shrink-0 flex-col border-b border-border bg-card/30 md:w-[300px] md:border-b-0 md:border-r lg:w-[340px]">
        <div className="space-y-2 border-b border-border p-3">
          <SearchInput
            value={search}
            onValueChange={onSearchChange}
            placeholder={t('common.search')}
          />
          <div className="flex gap-2">
            <StateFilter
              value={state}
              onChange={onStateChange}
              states={states}
              allLabel={t('common.all')}
              className="w-full min-w-0"
            />
            <GroupFilter value={group} onChange={onGroupChange} isFullWidth />
          </div>
        </div>
        {(isLoading || isFiltered || isTruncated) && (
          <div className="border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
            {isLoading
              ? t('common.loading')
              : totalCount
                ? t('fleet.listCountOf', {
                    shown: formatNumber(vehicles.length),
                    total: formatNumber(totalCount),
                  })
                : formatNumber(vehicles.length)}
            {isTruncated ? t('fleet.listFirstThousand') : ''}
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          <FleetMapRows
            vehicles={vehicles}
            selectedId={selectedId}
            onSelectVehicle={onSelectVehicle}
          />
        </div>
      </aside>
      {panel}
      <div className="relative min-h-[300px] flex-1">
        <MapCanvas {...props} />
      </div>
    </div>
  );
}
