import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Calendar, Car, IdCard, Mail, MoreHorizontal, Pencil, Phone, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  EmptyState,
  MENU_CONTENT,
  MENU_ITEM,
  MENU_ITEM_DESTRUCTIVE,
  MENU_SEPARATOR,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { HOURLY, useNow } from '@/hooks/useNow';
import type { DriverRow as DriverRowData } from '@/lib/api/drivers';
import { documentState } from '@/lib/expiryStanding';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';

/**
 * The expiry is a day, stored as UTC midnight of it; read in the reader's own
 * zone it showed the day before anywhere west of Greenwich.
 */
const EXPIRY_DATE: Intl.DateTimeFormatOptions = { ...DATE_NUMERIC, timeZone: 'UTC' };

interface DriversTableProps {
  drivers: DriverRowData[];
  onEdit: (driver: DriverRowData) => void;
  onDelete: (driver: DriverRowData) => void;
}

export function DriversTable({ drivers, onEdit, onDelete }: DriversTableProps) {
  const { t } = useTranslation();
  if (drivers.length === 0) {
    return <EmptyState title={t('drivers.notFound')} />;
  }

  return (
    <Table stickyHeader stackBelow="lg" containerClassName="md:min-h-0 md:flex-1">
      <TableHeader>
        <TableRow className="border-b border-border">
          <TableHead className="text-left p-3 text-sm font-medium text-muted-foreground">
            {t('drivers.driver')}
          </TableHead>
          <TableHead className="text-left p-3 text-sm font-medium text-muted-foreground">
            {t('drivers.contact')}
          </TableHead>
          <TableHead className="text-left p-3 text-sm font-medium text-muted-foreground">
            {t('drivers.license')}
          </TableHead>
          <TableHead className="text-center p-3 text-sm font-medium text-muted-foreground">
            {t('common.vehicles')}
          </TableHead>
          <TableHead className="text-center p-3 text-sm font-medium text-muted-foreground">
            {t('common.status')}
          </TableHead>
          <TableHead className="w-12"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {drivers.map((driver) => (
          <DriverRow
            key={driver.id}
            driver={driver}
            onEdit={() => onEdit(driver)}
            onDelete={() => onDelete(driver)}
          />
        ))}
      </TableBody>
    </Table>
  );
}

interface DriverRowProps {
  driver: DriverRowData;
  onEdit: () => void;
  onDelete: () => void;
}

function DriverRow({ driver, onEdit, onDelete }: DriverRowProps) {
  const { t } = useTranslation();
  // Hourly rather than per-render: expiry is measured in days, and reading the
  // clock during render leaves a page open overnight still calling a licence
  // valid.
  const now = useNow(HOURLY);
  // Calendar days, as on the driver's page: a licence is valid through its day.
  const { standing } = documentState(driver.licenseExpiry, new Date(now));
  const isLicenseExpired = standing === 'expired';
  const isLicenseExpiringSoon = standing === 'expiring';

  return (
    <TableRow className="border-b border-border hover:bg-secondary/50 transition-colors">
      <TableCell className="p-3">
        <div className="font-medium text-foreground">{driver.name}</div>
      </TableCell>
      <TableCell className="p-3">
        <div className="space-y-1">
          {driver.email && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Mail className="w-3 h-3" />
              {driver.email}
            </div>
          )}
          {driver.phone && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Phone className="w-3 h-3" />
              {driver.phone}
            </div>
          )}
          {!driver.email && !driver.phone && (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      </TableCell>
      <TableCell className="p-3">
        <div className="space-y-1">
          {driver.licenseNumber && (
            <div className="flex items-center gap-2 text-sm">
              <IdCard className="w-3 h-3 text-muted-foreground" />
              <span className="text-foreground">{driver.licenseNumber}</span>
            </div>
          )}
          {driver.licenseExpiry && (
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="w-3 h-3 text-muted-foreground" />
              <span
                className={
                  isLicenseExpired
                    ? 'text-error'
                    : isLicenseExpiringSoon
                      ? 'text-warning'
                      : 'text-muted-foreground'
                }
              >
                {formatDateTime(new Date(driver.licenseExpiry), EXPIRY_DATE)}
                {isLicenseExpired && ` ${t('drivers.licenseExpired')}`}
              </span>
            </div>
          )}
          {!driver.licenseNumber && !driver.licenseExpiry && (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      </TableCell>
      <TableCell className="p-3 text-center">
        <div className="flex items-center justify-center gap-1">
          <Car className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-foreground">{driver.vehicleCount}</span>
        </div>
      </TableCell>
      <TableCell className="p-3 text-center">
        <span
          className={`inline-flex px-2 py-1 text-xs font-medium rounded-md ${
            driver.isActive ? 'bg-success/12 text-success' : 'bg-muted text-muted-foreground'
          }`}
        >
          {driver.isActive ? t('drivers.statusActive') : t('drivers.statusInactive')}
        </span>
      </TableCell>
      <TableCell className="p-3">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('drivers.actionsMenu')}>
              <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className={MENU_CONTENT} sideOffset={5} align="end">
              <DropdownMenu.Item onClick={onEdit} className={MENU_ITEM}>
                <Pencil className="w-4 h-4" />
                {t('common.edit')}
              </DropdownMenu.Item>
              <DropdownMenu.Separator className={MENU_SEPARATOR} />
              <DropdownMenu.Item onClick={onDelete} className={MENU_ITEM_DESTRUCTIVE}>
                <Trash2 className="w-4 h-4" />
                {t('common.deactivate')}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </TableCell>
    </TableRow>
  );
}
