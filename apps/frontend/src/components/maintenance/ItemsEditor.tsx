import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RecordItemForm } from '@/components/maintenance/schemas';
import { Button, Input, Label } from '@/components/ui';

interface ItemsEditorProps {
  items: RecordItemForm[];
  onChange: (items: RecordItemForm[]) => void;
}

const BLANK: Record<string, RecordItemForm> = {
  PART: { kind: 'PART', description: '', partNumber: '', quantity: 1, unitPrice: 0 },
  LABOUR: { kind: 'LABOUR', description: '', partNumber: '', quantity: 1, unitPrice: 0 },
};

/**
 * Parts and labour on a record: what went in and what it cost per row. Labour
 * rows read hours and a rate; part rows read pieces, a price and an article —
 * the same shape the journal totals from.
 */
export function ItemsEditor({ items, onChange }: ItemsEditorProps) {
  const { t } = useTranslation();

  const set = (index: number, patch: Partial<RecordItemForm>) =>
    onChange(items.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div className="flex flex-col gap-2">
      <span className="font-medium text-sm">{t('maintenance.itemsTitle')}</span>
      {items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional — adding or removing one reindexes the rest by design
        <div key={index} className="flex flex-col gap-2 rounded-lg border border-border p-2">
          <div className="flex items-center gap-2">
            <select
              value={item.kind}
              onChange={(e) => set(index, { kind: e.target.value as 'PART' | 'LABOUR' })}
              className="min-h-[44px] rounded-md border border-border bg-card px-2 text-sm"
              aria-label={t('maintenance.itemsTitle')}
            >
              <option value="PART">{t('maintenance.addPart')}</option>
              <option value="LABOUR">{t('maintenance.addLabour')}</option>
            </select>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="ml-auto"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              aria-label={t('maintenance.removeItem')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`item-desc-${index}`}>
              {item.kind === 'PART' ? t('maintenance.itemName') : t('maintenance.itemDescription')}
            </Label>
            <Input
              id={`item-desc-${index}`}
              value={item.description}
              onChange={(e) => set(index, { description: e.target.value })}
              required={items.length > 0}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {item.kind === 'PART' && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`item-article-${index}`}>{t('maintenance.itemArticle')}</Label>
                <Input
                  id={`item-article-${index}`}
                  value={item.partNumber ?? ''}
                  onChange={(e) => set(index, { partNumber: e.target.value })}
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`item-qty-${index}`}>
                {item.kind === 'PART' ? t('maintenance.itemQty') : t('maintenance.itemHours')}
              </Label>
              <Input
                id={`item-qty-${index}`}
                type="number"
                min={0}
                step="any"
                value={String(item.quantity)}
                onChange={(e) => set(index, { quantity: Number(e.target.value) })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`item-price-${index}`}>
                {item.kind === 'PART' ? t('maintenance.itemPrice') : t('maintenance.itemRate')}
              </Label>
              <Input
                id={`item-price-${index}`}
                type="number"
                min={0}
                step="0.01"
                value={String(item.unitPrice)}
                onChange={(e) => set(index, { unitPrice: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-[44px]"
          onClick={() => onChange([...items, { ...BLANK.PART }])}
        >
          <Plus className="h-4 w-4" />
          {t('maintenance.addPart')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-[44px]"
          onClick={() => onChange([...items, { ...BLANK.LABOUR }])}
        >
          <Plus className="h-4 w-4" />
          {t('maintenance.addLabour')}
        </Button>
      </div>
    </div>
  );
}
