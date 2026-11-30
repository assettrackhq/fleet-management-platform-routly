import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input, Label, SELECT_CONTROL, TEXTAREA_CONTROL } from '@/components/ui';
import type { EventTypeFormData } from '../types';
import { DOMAINS, SEVERITIES } from '../types';

interface GeneralTabProps {
  /** A system type keeps its slug: renaming it must not regenerate one. */
  slugLocked?: boolean;
}

export function GeneralTab({ slugLocked = false }: GeneralTabProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const {
    register,
    setValue,
    formState: { errors },
  } = useFormContext<EventTypeFormData>();

  // Auto-generate slug from name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (slugLocked) return;
    const value = e.target.value;
    const slug = value
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    setValue('slug', slug, { shouldDirty: true });
  };

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor={`${fieldId}-domain`} className="block mb-1">
          {t('admin.domain')}
        </Label>
        <select id={`${fieldId}-domain`} {...register('domain')} className={SELECT_CONTROL}>
          {DOMAINS.map((domain) => (
            <option key={domain} value={domain}>
              {t(`admin.eventDomains.${domain}` as 'admin.eventDomains.GENERAL')}
            </option>
          ))}
        </select>
      </div>

      <div>
        <Label htmlFor={`${fieldId}-name`} className="block mb-1">
          {t('common.name')} <span className="text-error">*</span>
        </Label>
        <Input
          id={`${fieldId}-name`}
          className="w-full"
          type="text"
          {...register('name', { required: t('admin.nameRequired') })}
          onChange={(e) => {
            register('name').onChange(e);
            handleNameChange(e);
          }}
          placeholder={t('admin.eventNamePlaceholder')}
        />
        {errors.name && <p className="mt-1 text-sm text-error">{errors.name.message}</p>}
      </div>

      <div>
        <Label htmlFor={`${fieldId}-slug`} className="block mb-1">
          {t('admin.slug')} <span className="text-error">*</span>
        </Label>
        <Input
          id={`${fieldId}-slug`}
          className="w-full font-mono"
          type="text"
          disabled={slugLocked}
          {...register('slug', {
            required: t('admin.slugRequired'),
            pattern: { value: /^[a-z0-9-]+$/, message: t('admin.slugPattern') },
          })}
          placeholder={t('admin.eventSlugPlaceholder')}
        />
        {errors.slug && <p className="mt-1 text-sm text-error">{errors.slug.message}</p>}
      </div>

      <div>
        <Label htmlFor={`${fieldId}-description`} className="block mb-1">
          {t('common.description')}
        </Label>
        <textarea
          id={`${fieldId}-description`}
          {...register('description')}
          rows={3}
          className={TEXTAREA_CONTROL}
          placeholder={t('admin.eventDescriptionPlaceholder')}
        />
      </div>

      <div>
        <Label htmlFor={`${fieldId}-severity`} className="block mb-1">
          {t('admin.severity')}
        </Label>
        <select id={`${fieldId}-severity`} {...register('severity')} className={SELECT_CONTROL}>
          {SEVERITIES.map((sev) => (
            <option key={sev} value={sev}>
              {t(`alerts.severity.${sev}` as 'alerts.severity.LOW')}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-3">
        <Checkbox id="isActive" {...register('isActive')} />
        <label htmlFor="isActive" className="text-sm text-foreground">
          {t('admin.active')}
        </label>
      </div>
    </div>
  );
}
