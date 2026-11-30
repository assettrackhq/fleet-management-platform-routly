import { Plus, X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label } from '@/components/ui';
import { type HeaderPair, newHeaderPair } from './types';

interface HeadersEditorProps {
  pairs: HeaderPair[];
  onChange: (pairs: HeaderPair[]) => void;
}

/** Editable list of custom request headers sent with each webhook delivery. */
export function HeadersEditor({ pairs, onChange }: HeadersEditorProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const update = (index: number, patch: Partial<HeaderPair>) => {
    onChange(pairs.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const remove = (index: number) => {
    onChange(pairs.filter((_, i) => i !== index));
  };

  const add = () => onChange([...pairs, newHeaderPair()]);

  return (
    <fieldset className="min-w-0 space-y-2" aria-labelledby={labelId}>
      <Label id={labelId}>{t('admin.customHeaders')}</Label>
      {pairs.length === 0 && (
        <p className="text-xs text-muted-foreground">{t('admin.noHeaders')}</p>
      )}
      {pairs.map((pair, index) => (
        <div key={pair.id} className="flex items-center gap-2">
          <Input
            value={pair.key}
            onChange={(e) => update(index, { key: e.target.value })}
            placeholder={t('admin.header')}
            aria-label={t('admin.header')}
          />
          <Input
            value={pair.value}
            onChange={(e) => update(index, { value: e.target.value })}
            placeholder={t('admin.value')}
            aria-label={t('admin.value')}
          />
          <Button
            variant="destructive"
            size="icon"
            className="shrink-0"
            type="button"
            onClick={() => remove(index)}
            aria-label={t('admin.removeHeader')}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      ))}
      <Button variant="ghost" className="flex items-center gap-1.5" type="button" onClick={add}>
        <Plus className="w-4 h-4" />
        {t('admin.addHeader')}
      </Button>
    </fieldset>
  );
}
