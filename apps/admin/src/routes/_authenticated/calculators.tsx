import { createFileRoute } from '@tanstack/react-router';
import { CalculatorsPage } from '@/components/calculators/CalculatorsPage';

export const Route = createFileRoute('/_authenticated/calculators')({
  component: CalculatorsPage,
});
