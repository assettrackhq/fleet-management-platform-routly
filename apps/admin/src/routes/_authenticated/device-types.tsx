import { createFileRoute } from '@tanstack/react-router';
import { DeviceTypesPage } from '@/components/device-types/DeviceTypesPage';

export const Route = createFileRoute('/_authenticated/device-types')({
  component: DeviceTypesPage,
});
