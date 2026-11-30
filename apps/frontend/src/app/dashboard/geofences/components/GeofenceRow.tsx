import type { GeofenceCategory } from '@routly/shared';
import { Link } from '@tanstack/react-router';
import {
  AlertTriangle,
  Building2,
  Circle,
  Coffee,
  Fuel,
  HardHat,
  type LucideIcon,
  Map,
  MapPin,
  Package,
  Pencil,
  Pentagon,
  School,
  ShieldAlert,
  Trash2,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, TableCell, TableRow } from '@/components/ui';
import type { GeofenceResponse } from '@/lib/api/geofences';
import { formatSpeed } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';

// Type-safe icon mapping for geofence categories
const CATEGORY_ICON_MAP: Record<GeofenceCategory, LucideIcon> = {
  DEPOT: Warehouse,
  WAREHOUSE: Package,
  CUSTOMER: Building2,
  WORK_SITE: HardHat,
  GAS_STATION: Fuel,
  SERVICE_CENTER: Wrench,
  REST_AREA: Coffee,
  NO_GO_ZONE: ShieldAlert,
  DANGER_ZONE: AlertTriangle,
  SCHOOL_ZONE: School,
  TERRITORY: Map,
  CUSTOM: MapPin,
};

interface GeofenceRowProps {
  geofence: GeofenceResponse;
  onEdit: (g: GeofenceResponse) => void;
  onDelete: (g: GeofenceResponse) => void;
}

export function GeofenceRow({ geofence, onEdit, onDelete }: GeofenceRowProps) {
  const { t } = useTranslation();
  const CategoryIcon = CATEGORY_ICON_MAP[geofence.category] || MapPin;
  const categoryLabel = t(
    `geofences.categories.${geofence.category}` as 'geofences.categories.DEPOT'
  );

  const alerts = [];
  if (geofence.alertOnEnter) alerts.push(t('geofences.alertEnter'));
  if (geofence.alertOnExit) alerts.push(t('geofences.alertExit'));
  if (geofence.alertMinDwell)
    alerts.push(t('geofences.alertMinDwell', { minutes: geofence.alertMinDwell }));
  if (geofence.alertMaxDwell)
    alerts.push(t('geofences.alertMaxDwell', { minutes: geofence.alertMaxDwell }));

  return (
    <TableRow className="hover:bg-secondary/30 transition-colors">
      <TableCell>
        <div className="flex items-center gap-3">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: geofence.color }}
            title={geofence.color}
          />
          <div>
            <Link
              to="/dashboard/geofences/$id"
              params={{ id: geofence.id }}
              className="font-medium text-foreground transition-colors hover:text-accent"
            >
              {geofence.name}
            </Link>
            {geofence.description && (
              <div className="text-xs text-muted-foreground truncate max-w-[200px] max-md:hidden">
                {geofence.description}
              </div>
            )}
            {/* A phone card carries category and speed limit here, not as lines of their own. */}
            <div className="text-xs text-muted-foreground md:hidden">
              {categoryLabel}
              {geofence.speedLimit ? ` · ${formatSpeed(geofence.speedLimit)}` : null}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="max-xl:hidden!">
        <div className="flex items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
          {geofence.type === 'CIRCLE' ? (
            <>
              <Circle className="w-4 h-4" />
              <span>{t('geofences.circle')}</span>
              {geofence.radius && (
                <span className="text-xs">
                  ({formatNumber(Math.round(geofence.radius))} {t('format.units.m')})
                </span>
              )}
            </>
          ) : (
            <>
              <Pentagon className="w-4 h-4" />
              <span>{t('geofences.polygon')}</span>
            </>
          )}
        </div>
      </TableCell>
      <TableCell className="max-md:hidden!">
        <div className="flex items-center gap-2">
          <CategoryIcon className="w-4 h-4 shrink-0 text-muted-foreground" />
          <span className="whitespace-nowrap text-sm">{categoryLabel}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm max-md:hidden!">
        {geofence.speedLimit ? (
          <span className="text-warning font-medium">{formatSpeed(geofence.speedLimit)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        {alerts.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {alerts.map((alert) => (
              <Badge key={alert} variant="accent">
                {alert}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">{t('common.none')}</span>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm">
        {geofence.applyToAll ? (
          <span className="text-success">{t('common.allVehicles')}</span>
        ) : (
          <span>
            {geofence.vehicleCount} {t('common.vehicleUnit', { count: geofence.vehicleCount })}
          </span>
        )}
      </TableCell>
      <TableCell className="text-sm max-xl:hidden!">
        {geofence.group ? (
          <div className="flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: geofence.group.color }}
            />
            <span>{geofence.group.name}</span>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEdit(geofence)}
            aria-label={t('geofences.edit')}
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            variant="destructive"
            size="icon"
            onClick={() => onDelete(geofence)}
            aria-label={t('geofences.delete')}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
