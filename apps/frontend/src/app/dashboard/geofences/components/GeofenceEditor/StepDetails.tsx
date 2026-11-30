import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Button, Card, Label } from '@/components/ui';
import { MiniMapPreview } from './MiniMapPreview';
import type { GeofenceGeometry } from './types';
import { calculateArea, calculateCircleArea, formatArea } from './utils';

interface StepDetailsProps {
  geometry: GeofenceGeometry;
  onEditGeometry: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function StepDetails({ geometry, onEditGeometry, onConfirm, onCancel }: StepDetailsProps) {
  const { t } = useTranslation();
  const area =
    geometry.type === 'CIRCLE'
      ? calculateCircleArea(geometry.radius)
      : calculateArea(geometry.coordinates);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-6">
        {/* Map preview. A dead map degrades to its caption, not to a crash:
          the numbers below are computed from the geometry, not the map. */}
        <div className="mb-6">
          <Label className="block mb-2">{t('geofences.preview')}</Label>
          <ErrorBoundary
            fallback={
              <p className="py-4 text-center text-sm text-muted-foreground">
                {t('geofences.mapUnavailable')}
              </p>
            }
          >
            <MiniMapPreview
              geometry={geometry}
              onClick={onEditGeometry}
              actionLabel={t('geofences.clickToEdit')}
              className="h-40"
            />
          </ErrorBoundary>
          <p className="text-xs text-muted-foreground mt-1 text-center">
            {t('geofences.clickToEdit')}
          </p>
        </div>

        <div className="space-y-4 p-4 bg-secondary/30 rounded-md">
          <h3 className="font-medium">{t('geofences.geometryDetails')}</h3>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">{t('geofences.typeLabel')}</span>
              <span className="ml-2">
                {geometry.type === 'CIRCLE' ? t('geofences.circle') : t('geofences.polygon')}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">{t('geofences.areaLabel')}</span>
              <span className="ml-2">{formatArea(area)}</span>
            </div>

            {geometry.type === 'CIRCLE' && (
              <>
                <div>
                  <span className="text-muted-foreground">{t('geofences.centerLabel')}</span>
                  <span className="ml-2 font-mono text-xs">
                    {geometry.center[1].toFixed(6)}, {geometry.center[0].toFixed(6)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">{t('geofences.radius')}</span>
                  <span className="ml-2">{geometry.radius} m</span>
                </div>
              </>
            )}

            {geometry.type === 'POLYGON' && (
              <div>
                <span className="text-muted-foreground">{t('geofences.pointsLabel')}</span>
                <span className="ml-2">{geometry.coordinates.length}</span>
              </div>
            )}
          </div>
        </div>

        <p className="text-sm text-muted-foreground mt-6">{t('geofences.nextStepHint')}</p>
      </div>

      <Card className="p-4 border-t flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button className="flex-1" onClick={onConfirm}>
          {t('geofences.saveGeometry')}
        </Button>
      </Card>
    </div>
  );
}
