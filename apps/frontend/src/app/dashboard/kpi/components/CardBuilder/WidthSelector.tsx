import { useTranslation } from 'react-i18next';
import { Label, SegmentedControl } from '@/components/ui';
import { CARD_WIDTHS } from '../../constants';
import type { CardWidth } from '../../types';

interface WidthSelectorProps {
  value: CardWidth;
  onChange: (value: CardWidth) => void;
}

export function WidthSelector({ value, onChange }: WidthSelectorProps) {
  const { t } = useTranslation();
  const options = CARD_WIDTHS.map((w) => ({ value: String(w.value), label: t(w.labelKey) }));
  return (
    <div>
      <Label>{t('kpiBuilder.cardWidth')}</Label>
      <SegmentedControl
        options={options}
        value={String(value)}
        onChange={(next) => onChange(Number(next) as CardWidth)}
        aria-label={t('kpiBuilder.cardWidth')}
        className="mt-1.5"
      />
    </div>
  );
}
