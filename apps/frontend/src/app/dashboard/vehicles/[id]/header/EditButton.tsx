import { Link } from '@tanstack/react-router';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import type { VehicleResponse } from '@/lib/api';

/**
 * "Edit": the unit's properties panel on the vehicles screen. The modal this
 * opened is gone; the panel is the one place a unit's properties are edited,
 * section by section, each save on the unit's timeline.
 */
export function EditButton({ vehicle }: { vehicle: VehicleResponse }) {
  const { t } = useTranslation();
  return (
    <Button variant="outline" asChild>
      <Link
        to="/dashboard/vehicles/manage"
        search={{ record: vehicle.id }}
        aria-label={t('vehiclePage.actions.edit')}
        title={t('vehiclePage.actions.edit')}
      >
        <Pencil />
        <span className="hidden lg:inline">{t('vehiclePage.actions.edit')}</span>
      </Link>
    </Button>
  );
}
