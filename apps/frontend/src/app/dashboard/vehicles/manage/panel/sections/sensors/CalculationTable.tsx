import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Input } from '@/components/ui';

interface CalculationTableProps {
  rows: { x: string; y: string }[];
  onChange: (rows: { x: string; y: string }[]) => void;
}

/**
 * x → y points: what the device sends against what it means. Where a fuel
 * probe's calibration lives now (#110), and any other sensor's curve.
 */
export function CalculationTable({ rows, onChange }: CalculationTableProps) {
  const { t } = useTranslation();
  const set = (i: number, key: 'x' | 'y', value: string) =>
    onChange(rows.map((row, j) => (j === i ? { ...row, [key]: value } : row)));

  return (
    <fieldset className="min-w-0 rounded-md border border-border p-3">
      <legend className="px-1 text-xs font-medium text-foreground">
        {t('unitSensors.table.title')}
      </legend>
      <p className="mb-2 text-xs text-muted-foreground">{t('unitSensors.table.hint')}</p>
      {rows.length > 0 && (
        <div className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-x-2 gap-y-1.5">
          <span className="text-xs text-muted-foreground">{t('unitSensors.table.x')}</span>
          <span className="text-xs text-muted-foreground">{t('unitSensors.table.y')}</span>
          <span />
          {rows.map((row, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity but their place
            <div key={i} className="contents">
              <Input
                type="number"
                step="any"
                aria-label={`${t('unitSensors.table.x')} ${i + 1}`}
                value={row.x}
                onChange={(event) => set(i, 'x', event.target.value)}
                className="font-mono tabular-nums"
              />
              <Input
                type="number"
                step="any"
                aria-label={`${t('unitSensors.table.y')} ${i + 1}`}
                value={row.y}
                onChange={(event) => set(i, 'y', event.target.value)}
                className="font-mono tabular-nums"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={t('unitSensors.table.removeRow', { n: i + 1 })}
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => onChange([...rows, { x: '', y: '' }])}
      >
        <Plus className="size-4" />
        {t('unitSensors.table.addRow')}
      </Button>
    </fieldset>
  );
}
