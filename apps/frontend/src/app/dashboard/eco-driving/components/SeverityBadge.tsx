import { useTranslation } from 'react-i18next';
import type { SeverityLevel } from '@/lib/api';
import { WHOLE } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { severityBadgeClass } from './utils';

interface SeverityBadgeProps {
  level: SeverityLevel | null;
  score?: number | null;
  className?: string;
}

/** Traffic-light severity badge; optionally shows the numeric EcoScore. */
export function SeverityBadge({ level, score, className }: SeverityBadgeProps) {
  const { t } = useTranslation();
  const label =
    score !== undefined && score !== null
      ? formatNumber(score, WHOLE)
      : level
        ? t(`eco.levels.${level}`)
        : '—';
  return (
    <span
      className={cn(
        'inline-flex px-2 py-0.5 rounded-md text-xs font-medium tabular-nums',
        severityBadgeClass(level),
        className
      )}
    >
      {label}
    </span>
  );
}
