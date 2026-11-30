import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type SheetSnap, SnapSheet } from '@/components/sheet';
import { SearchInput } from '@/components/ui';
import { formatNumber } from '@/lib/locale';
import { GroupFilter } from '../GroupFilter';
import { StateFilter } from '../StateFilter';
import { CompactVehicleCard } from './CompactVehicleCard';
import { FleetMapRows } from './FleetMapRows';
import { MapCanvas } from './MapCanvas';
import type { FleetMapViewProps } from './types';

export function MobileFleetMap(props: FleetMapViewProps) {
  const { t } = useTranslation();
  const [snap, setSnap] = useState<SheetSnap>('peek');
  const [showList, setShowList] = useState(false);
  const [sheetHeight, setSheetHeight] = useState(164);
  const [focusRequest, requestFocus] = useState(0);
  const selected = props.vehicles.find((vehicle) => vehicle.id === props.selectedId);
  const compact = selected && !showList;
  useEffect(() => {
    if (props.selectedId) {
      setShowList(false);
      setSnap('peek');
    }
  }, [props.selectedId]);
  const select = (id: string) => {
    requestFocus((request) => request + 1);
    setShowList(false);
    setSnap('peek');
    if (props.selectedId !== id) props.onSelectVehicle(id);
  };
  const count = t('replay.vehicleCount', { count: props.vehicles.length });
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden overscroll-none">
      <div className="absolute inset-0 touch-none">
        <MapCanvas
          {...props}
          mobile
          sheetHeight={sheetHeight}
          focusRequest={focusRequest}
          onSelectVehicle={select}
        />
      </div>
      <SnapSheet
        label={compact ? selected.name : count}
        snap={snap}
        onSnapChange={setSnap}
        peekHeight={compact ? 214 : 164}
        onHeightChange={setSheetHeight}
        header={
          compact ? (
            <CompactVehicleCard vehicle={selected} onBack={() => setShowList(true)} />
          ) : (
            <div className="space-y-2 px-3 pb-3 [&_input]:min-h-11 [&_button]:min-h-11">
              <SearchInput
                value={props.search}
                onValueChange={props.onSearchChange}
                placeholder={t('common.search')}
              />
              <div className="flex gap-2">
                <StateFilter
                  value={props.state}
                  onChange={props.onStateChange}
                  states={props.states}
                  allLabel={t('common.all')}
                  className="w-full min-w-0"
                />
                <GroupFilter value={props.group} onChange={props.onGroupChange} isFullWidth />
              </div>
            </div>
          )
        }
      >
        {!compact && (
          <>
            {(props.isLoading || props.isTruncated) && (
              <p className="px-3 py-1 text-xs text-muted-foreground">
                {props.isLoading
                  ? t('common.loading')
                  : t('fleet.listCountOf', {
                      shown: formatNumber(props.vehicles.length),
                      total: formatNumber(props.totalCount ?? props.vehicles.length),
                    })}
                {props.isTruncated ? t('fleet.listFirstThousand') : ''}
              </p>
            )}
            <FleetMapRows
              vehicles={props.vehicles}
              selectedId={props.selectedId}
              onSelectVehicle={select}
            />
          </>
        )}
      </SnapSheet>
    </div>
  );
}
