import { ModalShell } from '@routly/ui';
import { X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { getMetricDef } from '../../constants';
import type { CardConfig } from '../../types';
import {
  DEFAULT_ROLLING_DAYS,
  generateId,
  getDefaultDateRange,
  MAX_DATE_RANGE_DAYS,
  resolveDateRange,
  validateDateRange,
} from '../../utils';
import { CardPreview } from './CardPreview';
import { ConfigPanel } from './ConfigPanel';

interface CardBuilderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: CardConfig) => void;
  initial?: CardConfig;
}

function createDefaultConfig(): CardConfig {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    title: '',
    vizType: 'singleNumber',
    metric: 'tripCount',
    grouping: 'none',
    cardWidth: 6,
    dateRange: getDefaultDateRange(),
    rollingDays: DEFAULT_ROLLING_DAYS,
    filters: {},
    createdAt: now,
    updatedAt: now,
  };
}

/** A rolling card opens on the days it shows today, not the ones it was saved with. */
function withResolvedDates(card: CardConfig): CardConfig {
  return { ...card, dateRange: resolveDateRange(card) };
}

export function CardBuilderDialog({ isOpen, onClose, onSave, initial }: CardBuilderDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [config, setConfig] = useState<CardConfig>(() =>
    initial ? withResolvedDates(initial) : createDefaultConfig()
  );

  useResetOnChange([isOpen, initial], () => {
    if (isOpen) setConfig(initial ? withResolvedDates(initial) : createDefaultConfig());
  });

  // ModalShell closes on Escape. Radix Select does too, and it sees the key
  // first; while its list is still open the dialog stays, so one press closes
  // one layer.
  const handleDismiss = () => {
    if (document.querySelector('[data-radix-select-trigger][data-state="open"]')) return;
    onClose();
  };

  if (!isOpen) return null;

  const dateError = validateDateRange(config.dateRange.from, config.dateRange.to);

  const handleSave = () => {
    if (dateError) return;
    // Falling back to the metric key named the card "tripCount card" on the
    // board — an internal identifier shown to the customer. The catalogue
    // already carries a written label for every metric.
    const title = config.title.trim() || t(getMetricDef(config.metric).labelKey);
    onSave({ ...config, title });
    onClose();
  };

  return (
    <ModalShell
      onClose={handleDismiss}
      labelledBy={titleId}
      className="max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <h2 id={titleId} className="text-lg font-semibold text-foreground">
          {initial ? t('kpiBuilder.editCard') : t('kpiBuilder.addCard')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t('kpiBuilder.closeDialog')}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
        <div className="overflow-y-auto">
          <ConfigPanel config={config} onChange={setConfig} />
        </div>
        <div className="hidden lg:block overflow-hidden">
          <CardPreview config={config} />
        </div>
      </div>

      <div className="flex items-center justify-between px-6 py-4 border-t border-border shrink-0">
        {dateError ? (
          <p className="text-sm text-error">
            {t(`kpiBuilder.${dateError}`, { days: MAX_DATE_RANGE_DAYS })}
          </p>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={!!dateError}>
            {initial ? t('common.saveChanges') : t('kpiBuilder.addCard')}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
