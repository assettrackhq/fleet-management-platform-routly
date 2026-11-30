import { Redo, Trash2, Undo } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import { useIsTouch } from '@/hooks/useMediaQuery';
import { MIN_POLYGON_POINTS } from './constants';
import { calculateArea, formatArea } from './utils';

interface PolygonControlsProps {
  points: [number, number][];
  isComplete: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

export function PolygonControls({
  points,
  isComplete,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
}: PolygonControlsProps) {
  const { t } = useTranslation();
  const isTouch = useIsTouch();
  const area = isComplete && points.length >= MIN_POLYGON_POINTS ? calculateArea(points) : 0;

  return (
    <Card className="p-4 bg-card/95 backdrop-blur-sm border-t gap-0">
      {points.length === 0 && (
        <p className="text-sm text-muted-foreground text-center mb-4">
          {t(isTouch ? 'geofences.addPointsTouch' : 'geofences.addPoints')}
        </p>
      )}

      {points.length > 0 && !isComplete && (
        <p className="text-sm text-muted-foreground text-center mb-4">
          {points.length < MIN_POLYGON_POINTS
            ? t('geofences.pointsToGo', { count: MIN_POLYGON_POINTS - points.length })
            : t(isTouch ? 'geofences.closePolygonHintTouch' : 'geofences.closePolygonHint')}
        </p>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ControlButton
            icon={<Undo className="w-4 h-4" />}
            label={t('geofences.undo')}
            onClick={onUndo}
            disabled={!canUndo}
          />
          <ControlButton
            icon={<Redo className="w-4 h-4" />}
            label={t('geofences.redo')}
            onClick={onRedo}
            disabled={!canRedo}
          />
          <ControlButton
            icon={<Trash2 className="w-4 h-4" />}
            label={t('common.clear')}
            onClick={onClear}
            disabled={points.length === 0}
            variant="destructive"
          />
        </div>

        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span>
            {t('geofences.pointsLabel')} {points.length}
          </span>
          {isComplete && (
            <span>
              {t('geofences.areaLabel')} {formatArea(area)}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

interface ControlButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'ghost' | 'destructive';
}

function ControlButton({ icon, label, onClick, disabled, variant = 'ghost' }: ControlButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      {icon}
    </Button>
  );
}
