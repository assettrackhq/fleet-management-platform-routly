import { FileText, Loader2, Save } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, Spinner } from '@/components/ui';
import { ColorPicker } from '@/components/ui/ColorPicker';
import { useBrandingSettings, useUpdateBrandingSettings } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { useRole } from '@/hooks/useRole';
import type { UpdateBrandingSettingsInput } from '@/lib/api';
import { InputField, SwitchField } from './BrandingFields';
import { LogoUploader } from './LogoUploader';

export function BrandingSettings() {
  const { t } = useTranslation();
  const { isAdmin } = useRole();

  const { data, isLoading } = useBrandingSettings(isAdmin);
  const updateSettings = useUpdateBrandingSettings();

  const [form, setForm] = useState<UpdateBrandingSettingsInput>({
    primaryColor: '#3B82F6',
    secondaryColor: '#6B7280',
    companyName: '',
    companyAddress: '',
    companyPhone: '',
    companyEmail: '',
    footerText: '',
    showPageNumbers: true,
    showGeneratedDate: true,
  });

  useResetOnChange([data], () => {
    if (data) {
      setForm({
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        companyName: data.companyName ?? '',
        companyAddress: data.companyAddress ?? '',
        companyPhone: data.companyPhone ?? '',
        companyEmail: data.companyEmail ?? '',
        footerText: data.footerText ?? '',
        showPageNumbers: data.showPageNumbers,
        showGeneratedDate: data.showGeneratedDate,
      });
    }
  });

  if (!isAdmin) {
    return null;
  }

  if (isLoading || !data) {
    return (
      <Card className="px-6 py-10 flex items-center justify-center gap-0">
        <Spinner />
      </Card>
    );
  }

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync(form);
      toast.success(t('settings.branding.updated'));
    } catch {
      toast.error(t('settings.branding.failed'));
    }
  };

  const updateField = <K extends keyof UpdateBrandingSettingsInput>(
    key: K,
    value: UpdateBrandingSettingsInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">
            {t('settings.branding.title')}
          </h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{t('settings.branding.description')}</p>
      </div>

      <div className="px-6 py-4 space-y-6">
        <LogoUploader logoUrl={data.logoUrl} />

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label={t('settings.branding.companyName')}
            value={form.companyName ?? ''}
            onChange={(v) => updateField('companyName', v)}
            placeholder={t('settings.branding.namePlaceholder')}
          />
          <InputField
            label={t('settings.branding.companyEmail')}
            value={form.companyEmail ?? ''}
            onChange={(v) => updateField('companyEmail', v)}
            placeholder={t('settings.branding.emailPlaceholder')}
            type="email"
          />
          <InputField
            label={t('settings.branding.companyAddress')}
            value={form.companyAddress ?? ''}
            onChange={(v) => updateField('companyAddress', v)}
            placeholder={t('settings.branding.addressPlaceholder')}
          />
          <InputField
            label={t('settings.branding.companyPhone')}
            value={form.companyPhone ?? ''}
            onChange={(v) => updateField('companyPhone', v)}
            placeholder="+1 234 567 8900"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ColorPicker
            label={t('settings.branding.primaryColor')}
            value={form.primaryColor ?? '#3B82F6'}
            onChange={(v) => updateField('primaryColor', v)}
          />
          <ColorPicker
            label={t('settings.branding.secondaryColor')}
            value={form.secondaryColor ?? '#6B7280'}
            onChange={(v) => updateField('secondaryColor', v)}
          />
        </div>

        <InputField
          label={t('settings.branding.footerText')}
          value={form.footerText ?? ''}
          onChange={(v) => updateField('footerText', v)}
          placeholder={t('settings.branding.footerPlaceholder')}
        />

        <div className="flex flex-col gap-3">
          <SwitchField
            label={t('settings.branding.showPageNumbers')}
            checked={form.showPageNumbers ?? true}
            onChange={(v) => updateField('showPageNumbers', v)}
          />
          <SwitchField
            label={t('settings.branding.showGeneratedDate')}
            checked={form.showGeneratedDate ?? true}
            onChange={(v) => updateField('showGeneratedDate', v)}
          />
        </div>

        <Button
          className="inline-flex items-center gap-2"
          type="button"
          onClick={handleSave}
          disabled={updateSettings.isPending}
        >
          {updateSettings.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {t('settings.branding.save')}
        </Button>
      </div>
    </Card>
  );
}
