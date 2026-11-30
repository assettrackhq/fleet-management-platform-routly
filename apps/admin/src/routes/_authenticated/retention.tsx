import { createFileRoute } from '@tanstack/react-router';
import { RetentionPage } from '@/components/retention/RetentionPage';

export const Route = createFileRoute('/_authenticated/retention')({
  component: RetentionPage,
});
