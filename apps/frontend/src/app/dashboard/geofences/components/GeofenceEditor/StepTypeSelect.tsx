import { Circle, Hexagon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useIsTouch } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import type { GeofenceType } from './types';

interface StepTypeSelectProps {
  selectedType: GeofenceType;
  onTypeSelect: (type: GeofenceType) => void;
}

export function StepTypeSelect({ selectedType, onTypeSelect }: StepTypeSelectProps) {
  const { t } = useTranslation();
  const isTouch = useIsTouch();
  return (
    <div className="flex flex-col items-center justify-center h-full p-6 space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-xl font-semibold">{t('geofences.howToDefine')}</h2>
        <p className="text-sm text-muted-foreground">{t('geofences.chooseShape')}</p>
      </div>

      <div className="flex gap-4">
        <TypeCard
          type="CIRCLE"
          isSelected={selectedType === 'CIRCLE'}
          onSelect={() => onTypeSelect('CIRCLE')}
          icon={<Circle className="w-10 h-10" />}
          title={t('geofences.circle')}
          description={t('geofences.circleHint')}
        />

        <TypeCard
          type="POLYGON"
          isSelected={selectedType === 'POLYGON'}
          onSelect={() => onTypeSelect('POLYGON')}
          icon={<Hexagon className="w-10 h-10" />}
          title={t('geofences.polygon')}
          description={t(isTouch ? 'geofences.polygonDrawHintTouch' : 'geofences.polygonDrawHint')}
        />
      </div>

      <p className="text-xs text-muted-foreground max-w-md text-center">
        {t('geofences.changeLater')}
      </p>
    </div>
  );
}

interface TypeCardProps {
  type: GeofenceType;
  isSelected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}

function TypeCard({ isSelected, onSelect, icon, title, description }: TypeCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex flex-col items-center p-6 rounded-md border-2 transition-all',
        'min-w-[180px] hover:border-accent/50 hover:bg-secondary/30',
        isSelected ? 'border-accent bg-accent/10' : 'border-border bg-card'
      )}
    >
      <div
        className={cn(
          'mb-4 p-3 rounded-full',
          isSelected ? 'bg-accent/20 text-accent' : 'bg-secondary text-muted-foreground'
        )}
      >
        {icon}
      </div>
      <h3 className="font-medium mb-1">{title}</h3>
      <p className="text-xs text-muted-foreground text-center">{description}</p>
    </button>
  );
}
