import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { formatNumber } from '@/lib/locale';

interface RecordMoneyProps {
  /** Null until picked: the backend then uses the organisation's currency. */
  currency: string | null;
  onCurrency: (currency: string | null) => void;
  manualCost: number | null;
  onManualCost: (cost: number | null) => void;
  /** The rows own the sum when there are any; the hand total otherwise. */
  hasItems: boolean;
  liveTotal: number | null;
}

/**
 * What the work cost: the currency and the total. Live from the rows while
 * there are any — the hand field locks then — otherwise typed by hand.
 */
export function RecordMoney({
  currency,
  onCurrency,
  manualCost,
  onManualCost,
  hasItems,
  liveTotal,
}: RecordMoneyProps) {
  const { t } = useTranslation();
  const shown = liveTotal ?? manualCost;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-currency">{t('maintenance.currency')}</Label>
          <Input
            id="record-currency"
            maxLength={3}
            value={currency ?? ''}
            placeholder={t('maintenance.currencyDefault')}
            onChange={(e) => onCurrency(e.target.value.toUpperCase() || null)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-total">{t('maintenance.grandTotal')}</Label>
          <Input
            id="record-total"
            type="number"
            min={0}
            step="0.01"
            value={shown === null ? '' : String(shown)}
            disabled={hasItems}
            title={hasItems ? t('maintenance.manualTotalHint') : undefined}
            onChange={(e) => onManualCost(e.target.value === '' ? null : Number(e.target.value))}
          />
        </div>
      </div>
      {hasItems && (
        <p className="-mt-2 text-muted-foreground text-xs">{t('maintenance.manualTotalHint')}</p>
      )}
      {shown !== null && (
        <p className="font-semibold text-sm" aria-live="polite">
          {t('maintenance.grandTotal')}:{' '}
          {formatNumber(shown, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          {currency ? ` ${currency}` : ''}
        </p>
      )}
    </>
  );
}
