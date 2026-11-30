import { useTranslation } from 'react-i18next';
import { useIsTouch } from '@/hooks/useMediaQuery';
import type { GeofenceType } from './types';

/** What the map area shows when the map cannot start. */
export function MapUnavailable({ type }: { type: GeofenceType }) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
      <p className="text-sm font-medium text-foreground">{t('geofences.mapUnavailable')}</p>
      <p className="text-sm text-muted-foreground">
        {type === 'CIRCLE'
          ? t('geofences.mapUnavailableCircleHint')
          : t('geofences.mapUnavailablePolygonHint')}
      </p>
    </div>
  );
}

export function DrawingHint({ type }: { type: GeofenceType }) {
  const { t } = useTranslation();
  const isTouch = useIsTouch();

  return (
    <div
      className="absolute bottom-20 left-1/2 -translate-x-1/2 z-10
            px-4 py-2 bg-card/90 backdrop-blur-sm rounded-md text-sm text-muted-foreground"
    >
      {type === 'CIRCLE'
        ? t(isTouch ? 'geofences.circleClickHintTouch' : 'geofences.circleClickHint')
        : t(isTouch ? 'geofences.polygonClickHintTouch' : 'geofences.polygonClickHint')}
    </div>
  );
}
