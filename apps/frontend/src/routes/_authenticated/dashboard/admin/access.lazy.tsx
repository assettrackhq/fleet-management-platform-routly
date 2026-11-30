import { createLazyFileRoute } from '@tanstack/react-router';
import AccessControlPage from '@/app/dashboard/admin/access/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/admin/access')({
  component: AccessControlPage,
});
