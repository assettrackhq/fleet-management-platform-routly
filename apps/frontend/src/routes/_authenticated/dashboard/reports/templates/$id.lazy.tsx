import { createLazyFileRoute } from '@tanstack/react-router';
import TemplatePage from '@/app/dashboard/reports/templates/TemplatePage';

export const Route = createLazyFileRoute('/_authenticated/dashboard/reports/templates/$id')({
  component: TemplatePage,
});
