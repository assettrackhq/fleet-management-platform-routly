import { createLazyFileRoute } from '@tanstack/react-router';
import ApiKeysPage from '@/app/dashboard/admin/api-keys/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/admin/api-keys')({
  component: ApiKeysPage,
});
