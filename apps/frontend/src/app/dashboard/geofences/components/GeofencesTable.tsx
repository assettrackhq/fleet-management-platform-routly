import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui';
import type { GeofenceResponse } from '@/lib/api/geofences';
import { GeofenceRow } from './GeofenceRow';

interface GeofencesTableProps {
  geofences: GeofenceResponse[];
  onEdit: (geofence: GeofenceResponse) => void;
  onDelete: (geofence: GeofenceResponse) => void;
}

export function GeofencesTable({ geofences, onEdit, onDelete }: GeofencesTableProps) {
  const { t } = useTranslation();
  return (
    <Table stickyHeader containerClassName="md:min-h-0 md:flex-1">
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-44 text-left text-sm font-medium text-muted-foreground">
            {t('common.name')}
          </TableHead>
          <TableHead className="max-xl:hidden! text-left text-sm font-medium text-muted-foreground">
            {t('common.type')}
          </TableHead>
          <TableHead className="text-left text-sm font-medium text-muted-foreground">
            {t('common.category')}
          </TableHead>
          <TableHead className="whitespace-nowrap text-left text-sm font-medium text-muted-foreground">
            {t('geofences.speedLimit')}
          </TableHead>
          <TableHead className="text-left text-sm font-medium text-muted-foreground">
            {t('geofences.alerts')}
          </TableHead>
          <TableHead className="text-left text-sm font-medium text-muted-foreground">
            {t('common.vehicles')}
          </TableHead>
          <TableHead className="max-xl:hidden! text-left text-sm font-medium text-muted-foreground">
            {t('common.group')}
          </TableHead>
          <TableHead className="text-right text-sm font-medium text-muted-foreground">
            {t('common.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {geofences.map((geofence) => (
          <GeofenceRow key={geofence.id} geofence={geofence} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </TableBody>
    </Table>
  );
}
