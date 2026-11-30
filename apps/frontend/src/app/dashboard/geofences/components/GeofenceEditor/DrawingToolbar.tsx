import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import type { EditorStep, GeofenceType } from './types';

interface DrawingToolbarProps {
  step: EditorStep;
  type: GeofenceType;
  onBack: () => void;
  onClose: () => void;
  title?: string;
}

export function DrawingToolbar({ step, type, onBack, onClose, title }: DrawingToolbarProps) {
  const { t } = useTranslation();
  const getTitle = () => {
    if (title) return title;
    if (step === 'type-select') return t('geofences.create');
    if (step === 'drawing') {
      return type === 'CIRCLE' ? t('geofences.drawCircle') : t('geofences.drawPolygon');
    }
    return t('geofences.detailsTitle');
  };

  const canGoBack = step !== 'type-select';

  return (
    <Card className="flex items-center justify-between px-4 py-3 border-b gap-0">
      <div className="flex items-center gap-3">
        {canGoBack && (
          <Button variant="ghost" size="icon" onClick={onBack} aria-label={t('geofences.goBack')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
        )}
        <h2 className="font-semibold">{getTitle()}</h2>
      </div>

      <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('geofences.closeEditor')}>
        <X className="w-5 h-5" />
      </Button>
    </Card>
  );
}
