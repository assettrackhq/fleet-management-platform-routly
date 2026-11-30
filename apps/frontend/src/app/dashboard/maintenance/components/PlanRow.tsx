import { CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Badge, Button, TableCell, TableRow } from '@/components/ui';
import type { MaintenancePlanView } from '@/lib/api';
import { dueText, PLAN_STATUS_TONE } from '@/lib/dueText';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { LegBars } from './LegBars';

interface PlanRowProps {
  plan: MaintenancePlanView;
  canEdit: boolean;
  singleVehicle: boolean;
  onComplete: (plan: MaintenancePlanView) => void;
  onEdit: (plan: MaintenancePlanView) => void;
  onDelete: (plan: MaintenancePlanView) => void;
}

/**
 * One plan in the intervals table. A disabled plan stays listed, greyed and
 * labelled as such instead of a standing it does not have, so it can be
 * opened and switched back on.
 */
export function PlanRow({
  plan,
  canEdit,
  singleVehicle,
  onComplete,
  onEdit,
  onDelete,
}: PlanRowProps) {
  const { t } = useTranslation();
  return (
    <TableRow className={cn(!plan.isEnabled && 'opacity-60')}>
      <TableCell className="font-medium">{plan.name}</TableCell>
      {!singleVehicle && (
        <TableCell>
          <RelatedChip
            type="vehicle"
            id={plan.vehicleId}
            label={plan.vehicle.name || plan.vehicle.plateNumber}
          />
        </TableCell>
      )}
      <TableCell>
        {plan.isEnabled ? (
          <Badge variant="secondary" className={PLAN_STATUS_TONE[plan.status]}>
            {dueText(plan.leading, t)}
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            {t('maintenance.planDisabled')}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <LegBars legs={plan.legs} />
      </TableCell>
      <TableCell className="text-muted-foreground text-xs">
        {plan.lastServiceAt
          ? formatDateTime(new Date(plan.lastServiceAt), DATE_NUMERIC)
          : t('maintenance.neverServiced')}
      </TableCell>
      <TableCell className="text-right">
        {canEdit && (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onComplete(plan)}
              aria-label={t('maintenance.complete')}
            >
              <CheckCircle2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(plan)}
              aria-label={t('common.edit')}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(plan)}
              aria-label={t('common.delete')}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}
