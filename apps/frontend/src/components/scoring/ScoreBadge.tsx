import { useTranslation } from 'react-i18next';
import type { DrivingLevel } from '@/lib/api';
import { cn } from '@/lib/utils';
import { levelTextClass } from './scoreMath';

interface ScoreBadgeProps {
  level: DrivingLevel | null | undefined;
  score?: number | null;
  className?: string;
}

/** Driving Score badge: the number in its level colour, or the level word. */
export function ScoreBadge({ level, score, className }: ScoreBadgeProps) {
  const { t } = useTranslation();
  const label =
    score !== undefined && score !== null
      ? String(Math.round(score))
      : level
        ? t(`driving.levels.${level}`)
        : '—';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium tabular-nums',
        levelTextClass(level),
        className
      )}
    >
      {label}
    </span>
  );
}
