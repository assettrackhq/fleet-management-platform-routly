import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui';
import { cn } from '@/lib/utils';
import { VIZ_TYPES } from '../../constants';
import type { VisualizationType } from '../../types';

interface VizTypeSelectorProps {
  value: VisualizationType;
  onChange: (value: VisualizationType) => void;
}

export function VizTypeSelector({ value, onChange }: VizTypeSelectorProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  return (
    <div>
      <Label id={`${fieldId}-viz`}>{t('kpiBuilder.visualization')}</Label>
      <fieldset
        aria-labelledby={`${fieldId}-viz`}
        className="min-w-0 grid grid-cols-4 gap-2 mt-1.5"
      >
        {VIZ_TYPES.map((vt) => (
          <button
            type="button"
            key={vt.key}
            onClick={() => onChange(vt.key)}
            aria-pressed={value === vt.key}
            className={cn(
              'flex flex-col items-center gap-1 p-2 rounded-md border text-xs transition-colors',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              value === vt.key
                ? 'border-accent bg-accent/10 text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/30'
            )}
          >
            <span className="text-base leading-none">{vt.icon}</span>
            <span>{t(vt.labelKey)}</span>
          </button>
        ))}
      </fieldset>
    </div>
  );
}
