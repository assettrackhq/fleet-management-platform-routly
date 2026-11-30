import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { toShown, toStored } from '@/components/fuel-module/fields';
import { EffectiveNote } from '@/components/profile-inheritance/EffectiveNote';
import type { ShownSource } from '@/components/profile-inheritance/useProfileLayer';
import { Input, Label } from '@/components/ui';
import type { ProfileTarget, TripProfile } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { TripNumberField } from './fields';

interface TripNumberControlProps {
  field: TripNumberField;
  value: TripProfile;
  disabled: boolean;
  source: ShownSource | undefined;
  scope: ProfileTarget['scope'];
  onChange: (key: TripNumberField['key'], stored: number) => void;
}

/** One numeric trip setting, in the unit a person reads it in, with where its value comes from. */
export function TripNumberControl({
  field,
  value,
  disabled,
  source,
  scope,
  onChange,
}: TripNumberControlProps) {
  const { t } = useTranslation();
  const id = useId();
  const unit = t(`tripDetection.units.${field.unit}`);
  const shown = toShown(field, value[field.key]);
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {t(`tripDetection.fields.${field.key}`)}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          min={0}
          step={field.step}
          disabled={disabled}
          className={cn('w-full', source?.own && 'border-accent')}
          value={shown}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (event.target.value !== '' && Number.isFinite(parsed) && parsed >= 0) {
              onChange(field.key, toStored(field, parsed));
            }
          }}
        />
        <span className="shrink-0 text-xs text-muted-foreground">{unit}</span>
      </div>
      <EffectiveNote
        value={field.zeroIsOff && shown === 0 ? t('tripDetection.off') : `${shown} ${unit}`}
        source={source}
        scope={scope}
      />
      {field.hint ? (
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t(`tripDetection.hints.${field.key as 'idleTimeoutMs'}`)}
        </p>
      ) : null}
    </div>
  );
}
