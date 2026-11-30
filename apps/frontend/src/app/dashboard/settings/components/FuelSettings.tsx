import { Fuel, Loader2, Save } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, Input, Label, Spinner } from '@/components/ui';
import { useFuelSettings, useUpdateFuelSettings } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { useRole } from '@/hooks/useRole';

export function FuelSettings() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { isAdmin } = useRole();

  const { data, isLoading } = useFuelSettings(isAdmin);
  const updateSettings = useUpdateFuelSettings();
  const [pricePerLiter, setPricePerLiter] = useState<number | ''>('');
  const [currency, setCurrency] = useState<string>('');

  useResetOnChange([data], () => {
    if (data) {
      setPricePerLiter(data.pricePerLiter);
      setCurrency(data.currency);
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
    const numericPrice = typeof pricePerLiter === 'number' ? pricePerLiter : Number(pricePerLiter);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      toast.error(t('settings.fuel.invalidPrice'));
      return;
    }
    if (!currency.trim()) {
      toast.error(t('settings.fuel.invalidCurrency'));
      return;
    }
    try {
      await updateSettings.mutateAsync({
        pricePerLiter: numericPrice,
        currency: currency.trim().toUpperCase(),
      });
      toast.success(t('settings.fuel.updated'));
    } catch {
      toast.error(t('settings.fuel.failed'));
    }
  };

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Fuel className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">{t('settings.fuel.title')}</h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{t('settings.fuel.description')}</p>
      </div>

      <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-1">
          <Label htmlFor={`${fieldId}-price`}>{t('settings.fuel.price')}</Label>
          <Input
            id={`${fieldId}-price`}
            className="mt-2 w-full"
            type="number"
            min={0}
            step="0.01"
            value={pricePerLiter}
            onChange={(event) => {
              const next = event.target.value;
              setPricePerLiter(next === '' ? '' : Number(next));
            }}
          />
          <p className="text-xs text-muted-foreground mt-1">
            {t('settings.fuel.default', { value: data.defaultPricePerLiter })}
          </p>
        </div>

        <div className="md:col-span-1">
          <Label htmlFor={`${fieldId}-currency`}>{t('settings.fuel.currency')}</Label>
          <Input
            id={`${fieldId}-currency`}
            className="mt-2 w-full"
            type="text"
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
          />
          <p className="text-xs text-muted-foreground mt-1">
            {t('settings.fuel.default', { value: data.defaultCurrency })}
          </p>
        </div>

        <div className="md:col-span-1 flex items-end">
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            onClick={handleSave}
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {t('settings.common.save')}
          </Button>
        </div>
      </div>
    </Card>
  );
}
