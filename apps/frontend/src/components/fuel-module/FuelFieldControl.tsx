import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EffectiveNote } from '@/components/profile-inheritance/EffectiveNote';
import { Input, Label, SELECT_CONTROL, Switch } from '@/components/ui';
import type { FuelProfile } from '@/lib/api';
import { cn } from '@/lib/utils';
import { type FuelField, type FuelSource, toShown, toStored } from './fields';

interface FuelFieldControlProps {
  field: FuelField;
  value: FuelProfile;
  /** What the level above gives; shown under the field. */
  inherited: FuelProfile;
  disabled?: boolean;
  onChange: <K extends keyof FuelProfile>(key: K, value: FuelProfile[K]) => void;
  /** Where each value comes from, at a rung that inherits from several (#196). */
  source?: FuelSource;
}

function useMonths() {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' });
    return Array.from({ length: 12 }, (_, i) => format.format(new Date(Date.UTC(2026, i, 1))));
  }, [i18n.language]);
}

/**
 * One field of the fuel module, with beneath it the value in effect and the
 * rung it comes from — or, for the fleet's own values, the shipped default.
 */
export function FuelFieldControl({
  field,
  value,
  inherited,
  disabled,
  onChange,
  source,
}: FuelFieldControlProps) {
  const { t } = useTranslation();
  const id = useId();
  const months = useMonths();
  const label = t(`fuelModule.fields.${field.key}`);
  const changed = JSON.stringify(value[field.key]) !== JSON.stringify(inherited[field.key]);

  const format = (profile: FuelProfile) => {
    switch (field.kind) {
      case 'number':
        return `${toShown(field, profile[field.key])} ${t(`fuelModule.units.${field.unit}`)}`;
      case 'boolean':
        return t(profile[field.key] ? 'fuelModule.yes' : 'fuelModule.no');
      case 'select':
        return t(`fuelModule.options.${field.key}.${profile[field.key]}` as never);
      case 'months':
        return profile.seasonalMonths.map((m) => months[m - 1]).join(', ') || '—';
    }
  };

  const control = (() => {
    switch (field.kind) {
      case 'number':
        return (
          <div className="flex items-center gap-2">
            <Input
              id={id}
              type="number"
              min={0}
              step={field.step}
              disabled={disabled}
              className={cn('w-full', changed && 'border-accent')}
              value={toShown(field, value[field.key])}
              onChange={(event) => {
                const parsed = Number(event.target.value);
                if (event.target.value !== '' && Number.isFinite(parsed)) {
                  onChange(field.key, toStored(field, parsed));
                }
              }}
            />
            <span className="shrink-0 text-xs text-muted-foreground">
              {t(`fuelModule.units.${field.unit}`)}
            </span>
          </div>
        );
      case 'boolean':
        return (
          <div className="flex min-h-11 items-center">
            <Switch
              id={id}
              disabled={disabled}
              checked={value[field.key]}
              onCheckedChange={(checked) => onChange(field.key, checked)}
            />
          </div>
        );
      case 'select':
        return (
          <select
            id={id}
            disabled={disabled}
            className={cn(SELECT_CONTROL, changed && 'border-accent')}
            value={value[field.key]}
            onChange={(event) =>
              onChange(field.key, event.target.value as FuelProfile[typeof field.key])
            }
          >
            {field.options.map((option) => (
              <option key={option} value={option}>
                {t(`fuelModule.options.${field.key}.${option}` as never)}
              </option>
            ))}
          </select>
        );
      case 'months':
        return (
          <div id={id} className="flex flex-wrap gap-1">
            {months.map((name, i) => {
              const month = i + 1;
              const on = value.seasonalMonths.includes(month);
              return (
                <button
                  key={name}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  className={cn(
                    'min-h-11 min-w-11 rounded-md border border-border px-2 text-xs',
                    on ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'
                  )}
                  onClick={() =>
                    onChange(
                      'seasonalMonths',
                      on
                        ? value.seasonalMonths.filter((m) => m !== month)
                        : [...value.seasonalMonths, month].sort((a, b) => a - b)
                    )
                  }
                >
                  {name}
                </button>
              );
            })}
          </div>
        );
    }
  })();

  return (
    <div className={cn('min-w-0', field.kind === 'months' && '@lg:col-span-2')}>
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </Label>
      {control}
      {source ? (
        <EffectiveNote value={format(value)} source={source.of(field.key)} scope={source.scope} />
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">
          {t('fuelModule.default', { value: format(inherited) })}
        </p>
      )}
    </div>
  );
}
