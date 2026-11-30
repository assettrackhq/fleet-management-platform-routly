import { createLazyFileRoute } from '@tanstack/react-router';
import RunPage from '@/app/dashboard/reports/runs/RunPage';
export const Route = createLazyFileRoute('/_authenticated/dashboard/reports/runs/$runId')({
  component: RunPage,
});
