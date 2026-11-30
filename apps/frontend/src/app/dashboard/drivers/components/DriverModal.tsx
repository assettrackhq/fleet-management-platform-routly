import { ModalShell } from '@routly/ui';
import type { ParseKeys } from 'i18next';
import { Calendar, IdCard, Loader2, Mail, Phone, User, X } from 'lucide-react';
import { useId } from 'react';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, DateField, Input, Label } from '@/components/ui';
import { useDriverForm } from './hooks';
import type { DriverModalProps } from './types';

export function DriverModal({ isOpen, onClose, driver, onSubmit, isLoading }: DriverModalProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { form, handleFormSubmit } = useDriverForm({ driver, onSubmit });

  const {
    control,
    register,
    formState: { errors, isDirty },
  } = form;

  if (!isOpen) return null;

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} dirty={isDirty} className="max-w-md">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 className="text-lg font-semibold text-foreground">
          {driver ? t('drivers.edit') : t('drivers.add')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={isLoading}
          aria-label={t('common.closeModal')}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

      <form onSubmit={handleFormSubmit}>
        <div className="px-6 py-4 space-y-4">
          <div>
            <Label htmlFor={`${fieldId}-name`} className="flex items-center gap-2 mb-1">
              <User className="w-4 h-4 text-muted-foreground" />
              {t('drivers.fullName')} *
            </Label>
            <Input
              id={`${fieldId}-name`}
              className="w-full"
              {...register('name')}
              type="text"
              placeholder={t('drivers.namePlaceholder')}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-error">{t(errors.name.message as ParseKeys)}</p>
            )}
          </div>

          <div>
            <Label htmlFor={`${fieldId}-phone`} className="flex items-center gap-2 mb-1">
              <Phone className="w-4 h-4 text-muted-foreground" />
              {t('drivers.phone')}
            </Label>
            <Input
              id={`${fieldId}-phone`}
              className="w-full"
              {...register('phone')}
              type="tel"
              placeholder="+1 234 567 890"
            />
          </div>

          <div>
            <Label htmlFor={`${fieldId}-email`} className="flex items-center gap-2 mb-1">
              <Mail className="w-4 h-4 text-muted-foreground" />
              {t('drivers.email')}
            </Label>
            <Input
              id={`${fieldId}-email`}
              className="w-full"
              {...register('email')}
              type="email"
              placeholder={t('drivers.emailPlaceholder')}
            />
            {errors.email && (
              <p className="mt-1 text-sm text-error">{t(errors.email.message as ParseKeys)}</p>
            )}
          </div>

          <div>
            <Label htmlFor={`${fieldId}-license-number`} className="flex items-center gap-2 mb-1">
              <IdCard className="w-4 h-4 text-muted-foreground" />
              {t('drivers.licenseNumber')}
            </Label>
            <Input
              id={`${fieldId}-license-number`}
              className="w-full"
              {...register('licenseNumber')}
              type="text"
              placeholder={t('drivers.licenseNumberPlaceholder')}
            />
          </div>

          <div>
            <Label htmlFor={`${fieldId}-license-expiry`} className="flex items-center gap-2 mb-1">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              {t('drivers.licenseExpiry')}
            </Label>
            {/* The picker is not an input, so it cannot be `register`ed —
                  Controller is how react-hook-form drives a custom control. */}
            <Controller
              name="licenseExpiry"
              control={control}
              render={({ field }) => (
                <DateField
                  id={`${fieldId}-license-expiry`}
                  className="w-full"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  aria-label={t('drivers.licenseExpiry')}
                />
              )}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <Button variant="ghost" type="button" onClick={onClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            {driver ? t('common.saveChanges') : t('drivers.add')}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
