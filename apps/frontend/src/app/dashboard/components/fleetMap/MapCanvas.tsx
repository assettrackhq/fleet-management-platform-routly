import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui';
import type { FleetMapViewProps } from './types';

const MapComponent = lazy(() => import('../FleetMapInner'));

interface MapCanvasProps
  extends Pick<
    FleetMapViewProps,
    'vehicles' | 'selectedId' | 'onSelectVehicle' | 'states' | 'overlay'
  > {
  mobile?: boolean;
  sheetHeight?: number;
  focusRequest?: number;
}

export function MapCanvas({
  states,
  mobile,
  vehicles,
  selectedId,
  onSelectVehicle,
  overlay,
  sheetHeight,
  focusRequest,
}: MapCanvasProps) {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="absolute inset-0 flex items-center justify-center bg-card">
          <Spinner label={t('common.loadingMap')} />
        </div>
      }
    >
      <MapComponent
        vehicles={vehicles}
        selectedId={selectedId}
        onSelectVehicle={onSelectVehicle}
        overlay={overlay}
        sheetHeight={sheetHeight}
        focusRequest={focusRequest}
        legendStates={states}
        mobile={mobile}
        showLegend={!mobile}
      />
    </Suspense>
  );
}
