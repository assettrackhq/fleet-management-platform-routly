import { useTranslation } from 'react-i18next';
import { DocumentExpiry } from '@/components/expiry/DocumentExpiry';
import { Badge, Button } from '@/components/ui';
import { useMaintenancePlans, useMaintenanceRecords } from '@/hooks';
import type { MaintenancePlanView, VehicleResponse } from '@/lib/api';
import { dueText, PLAN_STATUS_TONE } from '@/lib/dueText';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import { BlockCard } from './BlockCard';

const RANK: Record<MaintenancePlanView['status'], number> = { OVERDUE: 0, DUE_SOON: 1, OK: 2 };

interface MaintenanceBlockProps {
  vehicle: Pick<VehicleResponse, 'id' | 'insuranceExpiry' | 'inspectionExpiry'>;
  onOpenAll?: () => void;
}

/**
 * The nearest service plans, worst first, with where each one stands; the last
 * work done; and the insurance and inspection dates when the fleet keeps them.
 */
export function MaintenanceBlock({ vehicle, onOpenAll }: MaintenanceBlockProps) {
  const { t } = useTranslation();
  const vehicleId = vehicle.id;
  const { data, isLoading } = useMaintenancePlans({ vehicleId });
  const { data: records } = useMaintenanceRecords({ vehicleId, limit: 1 });
  const last = records?.data[0];
  const plans = (data ?? [])
    .filter((plan) => plan.isEnabled)
    .sort(
      (a, b) =>
        RANK[a.status] - RANK[b.status] ||
        (a.leading?.remaining ?? Infinity) - (b.leading?.remaining ?? Infinity)
    );

  return (
    <BlockCard
      title={t('vehiclePage.maintenance.title')}
      aside={
        onOpenAll ? (
          <Button variant="link" size="sm" onClick={onOpenAll}>
            {t('vehiclePage.all')}
          </Button>
        ) : null
      }
    >
      {plans.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {isLoading ? t('common.loading') : t('maintenance.empty')}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {plans.map((plan) => (
            <li key={plan.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-foreground">{plan.name}</span>
              <Badge variant="secondary" className={PLAN_STATUS_TONE[plan.status]}>
                {dueText(plan.leading, t)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {last ? (
        <p className="mt-2 truncate border-t border-border pt-2 text-sm">
          <span className="text-muted-foreground">{t('maintenance.lastRecordTitle')}: </span>
          {last.name}
          <span className="text-muted-foreground">
            {' · '}
            {formatDateTime(new Date(last.performedAt), DATE_NUMERIC)}
          </span>
        </p>
      ) : null}
      {vehicle.insuranceExpiry != null || vehicle.inspectionExpiry != null ? (
        <ul className="mt-2 border-t border-border pt-1">
          {vehicle.insuranceExpiry != null && (
            <DocumentExpiry
              label={t('maintenance.insuranceExpiry')}
              expiry={vehicle.insuranceExpiry}
            />
          )}
          {vehicle.inspectionExpiry != null && (
            <DocumentExpiry
              label={t('maintenance.inspectionExpiry')}
              expiry={vehicle.inspectionExpiry}
            />
          )}
        </ul>
      ) : null}
    </BlockCard>
  );
}
