import { createLazyFileRoute } from '@tanstack/react-router';
import GroupsPage from '@/app/dashboard/vehicles/groups/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/vehicles/groups')({
  component: GroupsPage,
});
