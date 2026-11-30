import { CreateCustomFieldSchema, type CustomFieldDefinition } from '@routly/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, Input, Label, SELECT_CONTROL } from '@/components/ui';
import { customFieldsApi } from '@/lib/api/customFields';

interface DefinitionFormProps {
  definition?: CustomFieldDefinition;
  onSaved: () => void;
  onCancel: () => void;
}
export function DefinitionForm({ definition, onSaved, onCancel }: DefinitionFormProps) {
  const { t } = useTranslation();
  const [key, setKey] = useState(definition?.key ?? '');
  const [label, setLabel] = useState(definition?.label ?? '');
  const [type, setType] = useState<CustomFieldDefinition['type']>(definition?.type ?? 'TEXT');
  const [required, setRequired] = useState(definition?.required ?? false);
  const [options, setOptions] = useState(
    (definition?.options ?? ['']).map((value) => ({ id: crypto.randomUUID(), value }))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const prefix = definition?.id ?? 'new-custom-field';
  const save = async () => {
    const body = {
      entity: 'VEHICLE' as const,
      key,
      label,
      type,
      required,
      options: type === 'SELECT' ? options.map((option) => option.value) : null,
      position: definition?.position ?? 0,
    };
    const parsed = CreateCustomFieldSchema.safeParse(body);
    if (!parsed.success) {
      setError(t('customFields.invalid'));
      return;
    }
    setBusy(true);
    try {
      if (definition)
        await customFieldsApi.update(definition.id, { label, required, options: body.options });
      else await customFieldsApi.create(parsed.data);
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('customFields.failed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-4">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div>
          <Label htmlFor={`${prefix}-label`}>{t('customFields.label')}</Label>
          <Input
            id={`${prefix}-label`}
            className="min-h-11"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor={`${prefix}-key`}>{t('customFields.key')}</Label>
          <Input
            id={`${prefix}-key`}
            className="min-h-11"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            disabled={Boolean(definition)}
            required
            pattern="[a-z][a-z0-9_]{0,39}"
          />
          <p className="text-xs text-muted-foreground">{t('customFields.immutable')}</p>
        </div>
        <div>
          <Label htmlFor={`${prefix}-type`}>{t('customFields.type')}</Label>
          <select
            id={`${prefix}-type`}
            className={`${SELECT_CONTROL} min-h-11`}
            value={type}
            disabled={Boolean(definition)}
            onChange={(e) => setType(e.target.value as CustomFieldDefinition['type'])}
          >
            {(['TEXT', 'NUMBER', 'SELECT', 'DATE'] as const).map((value) => (
              <option key={value} value={value}>
                {t(`customFields.types.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
          {t('customFields.required')}
        </label>
        {type === 'SELECT' && (
          <fieldset className="grid gap-2">
            <legend>{t('customFields.options')}</legend>
            {options.map((option, index) => (
              <div className="flex gap-2" key={option.id}>
                <Input
                  className="min-h-11"
                  aria-label={t('customFields.option', { number: index + 1 })}
                  value={option.value}
                  onChange={(e) =>
                    setOptions(
                      options.map((v, i) => (i === index ? { ...v, value: e.target.value } : v))
                    )
                  }
                  required
                />
                <Button
                  className="min-h-11"
                  type="button"
                  variant="outline"
                  onClick={() => setOptions(options.filter((_, i) => i !== index))}
                >
                  {t('customFields.remove')}
                </Button>
              </div>
            ))}
            <Button
              className="min-h-11"
              type="button"
              variant="outline"
              onClick={() => setOptions([...options, { id: crypto.randomUUID(), value: '' }])}
            >
              {t('customFields.addOption')}
            </Button>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button className="min-h-11" type="submit" disabled={busy}>
            {t('customFields.save')}
          </Button>
          <Button className="min-h-11" type="button" variant="ghost" onClick={onCancel}>
            {t('customFields.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
