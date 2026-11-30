import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { VEHICLE_COLORS } from '@/components/vehicles/types';
import { useCustomFields } from '@/hooks/useCustomFields';
import type { VehicleResponse } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { storedColorMark } from '@/lib/storedColor';
import { BlockCard } from './BlockCard';

interface PassportBlockProps {
  vehicle: VehicleResponse;
}

/**
 * Every registry field, in two columns: what the vehicle is, as the fleet
 * recorded it. The old card carried three of these and labelled the make
 * "Type".
 */
export function PassportBlock({ vehicle }: PassportBlockProps) {
  const { t } = useTranslation();
  const { data: customDefinitions } = useCustomFields();
  const none = <span className="text-muted-foreground">—</span>;
  const color = VEHICLE_COLORS.find((option) => option.value === vehicle.color);
  const unit = (value: number | null | undefined, key: 'l' | 'km' | 'kmh') =>
    typeof value === 'number' ? `${formatNumber(value)} ${t(`format.units.${key}`)}` : none;

  const rows: { id?: string; label: string; value: ReactNode }[] = [
    {
      label: t('unitProps.fields.ownershipStatus'),
      value: vehicle.ownershipStatus
        ? t(`unitProps.ownershipStatuses.${vehicle.ownershipStatus}`)
        : none,
    },
    {
      label: t('unitProps.fields.emissionStandard'),
      value: vehicle.emissionStandard
        ? t(`unitProps.emissionStandards.${vehicle.emissionStandard}`)
        : none,
    },
    {
      label: t('unitProps.fields.grossWeightKg'),
      value: vehicle.grossWeightKg == null ? none : formatNumber(vehicle.grossWeightKg),
    },
    {
      label: t('unitProps.fields.lengthMm'),
      value: vehicle.lengthMm == null ? none : formatNumber(vehicle.lengthMm),
    },
    {
      label: t('unitProps.fields.widthMm'),
      value: vehicle.widthMm == null ? none : formatNumber(vehicle.widthMm),
    },
    {
      label: t('unitProps.fields.heightMm'),
      value: vehicle.heightMm == null ? none : formatNumber(vehicle.heightMm),
    },
    { label: t('vehicles.brand'), value: vehicle.brand || none },
    { label: t('vehicles.model'), value: vehicle.model || none },
    { label: t('vehicles.year'), value: vehicle.year ?? none },
    {
      label: t('vehicles.color'),
      value: vehicle.color ? (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-3 rounded-full border border-border"
            style={storedColorMark(color?.hex ?? vehicle.color)}
          />
          {color ? t(color.labelKey) : vehicle.color}
        </span>
      ) : (
        none
      ),
    },
    {
      label: t('vehiclePage.passport.vin'),
      value: vehicle.vin ? <span className="font-mono text-xs">{vehicle.vin}</span> : none,
    },
    { label: t('vehicles.plateNumber'), value: vehicle.plateNumber || none },
    { label: t('common.group'), value: vehicle.group?.name ?? none },
    {
      label: t('vehiclePage.passport.class'),
      value: t(`vehiclePage.assetClass.${vehicle.assetClass ?? 'POWERED'}`),
    },
    { label: t('vehiclePage.passport.tank'), value: unit(vehicle.fuelTankVolume, 'l') },
    { label: t('vehiclePage.passport.speedLimit'), value: unit(vehicle.speedLimit, 'kmh') },
    { label: t('vehiclePage.passport.initialMileage'), value: unit(vehicle.initialMileage, 'km') },
    {
      label: t('common.driver'),
      value: vehicle.driver ? (
        <Link
          to="/dashboard/drivers/$id"
          params={{ id: vehicle.driver.id }}
          className="text-foreground hover:text-accent"
        >
          {vehicle.driver.name}
        </Link>
      ) : (
        <span className="text-muted-foreground">{t('vehicles.unassigned')}</span>
      ),
    },
  ];

  for (const def of customDefinitions ?? []) {
    const value = vehicle.customFields?.[def.key];
    if (value != null && value !== '')
      rows.push({ id: def.id, label: def.label, value: String(value) });
  }

  return (
    <BlockCard title={t('vehiclePage.passport.title')}>
      <div className="@container">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm @md:grid-cols-2">
          {rows.map(({ id, label, value }) => (
            <div key={id ?? label} className="flex min-w-0 items-baseline justify-between gap-3">
              <dt className="shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate text-right text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </BlockCard>
  );
}
