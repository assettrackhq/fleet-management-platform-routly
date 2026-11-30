import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import type { FuelQualityLabel } from '@/lib/api';

const qualityVariants = {
  GOOD: 'success',
  LIMITED: 'warning',
  NO_DATA: 'secondary',
} as const satisfies Record<FuelQualityLabel, string>;

export function FuelQualityBadge({ value }: { value: FuelQualityLabel }) {
  const { t } = useTranslation();
  return <Badge variant={qualityVariants[value]}>{t(`fuel.qualityLevels.${value}`)}</Badge>;
}
