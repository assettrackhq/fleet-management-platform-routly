import { createLazyFileRoute } from '@tanstack/react-router';
import MaintenanceRecordPage from '@/app/dashboard/maintenance/records/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/maintenance/records/$id')({
  component: MaintenanceRecordPage,
});
