import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Input, Label } from '@/components/ui';
import { useIsTouch } from '@/hooks/useMediaQuery';
import { MAX_RADIUS, MIN_RADIUS } from './constants';
import { calculateCircleArea, formatArea, formatRadius } from './utils';

interface CircleControlsProps {
  radius: number;
  onRadiusChange: (radius: number) => void;
  hasCenter: boolean;
}

export function CircleControls({ radius, onRadiusChange, hasCenter }: CircleControlsProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const isTouch = useIsTouch();
  const area = calculateCircleArea(radius);

  // Calculate slider position (logarithmic scale for better UX)
  const logMin = Math.log(MIN_RADIUS);
  const logMax = Math.log(MAX_RADIUS);
  const logValue = Math.log(radius);
  const sliderValue = ((logValue - logMin) / (logMax - logMin)) * 100;

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const percent = parseFloat(e.target.value);
    const logRadius = logMin + (percent / 100) * (logMax - logMin);
    onRadiusChange(Math.round(Math.exp(logRadius)));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!Number.isNaN(value)) {
      onRadiusChange(Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, value)));
    }
  };

  return (
    <Card className="p-4 bg-card/95 backdrop-blur-sm border-t gap-0">
      {!hasCenter && (
        <p className="text-sm text-muted-foreground text-center mb-4">
          {t(isTouch ? 'geofences.setCenterTouch' : 'geofences.setCenter')}
        </p>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <Label htmlFor={`${fieldId}-radius`} className="min-w-16">
            {t('geofences.radius')}
          </Label>
          <input
            id={`${fieldId}-radius`}
            type="range"
            min="0"
            max="100"
            step="0.5"
            value={sliderValue}
            onChange={handleSliderChange}
            className="flex-1 h-2 bg-secondary rounded-md appearance-none cursor-pointer
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4
              [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
              [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:cursor-grab
              [&::-webkit-slider-thumb]:active:cursor-grabbing"
            disabled={!hasCenter}
          />
          <div className="flex items-center gap-1 min-w-24">
            <Input
              className="w-20 text-right"
              type="number"
              min={MIN_RADIUS}
              max={MAX_RADIUS}
              value={radius}
              onChange={handleInputChange}
              disabled={!hasCenter}
            />
            <span className="text-sm text-muted-foreground">m</span>
          </div>
        </div>

        {hasCenter && (
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>
              {t('geofences.displayLabel')} {formatRadius(radius)}
            </span>
            <span>
              {t('geofences.areaLabel')} {formatArea(area)}
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}
