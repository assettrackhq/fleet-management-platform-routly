import { useTranslation } from 'react-i18next';
import type { ProfileTarget } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ShownSource } from './useProfileLayer';

interface EffectiveNoteProps {
  /** The value in effect, already formatted with its unit. */
  value: string;
  source: ShownSource | undefined;
  /** The rung being edited, which names a change made here. */
  scope: ProfileTarget['scope'];
}

/**
 * Under a field: the value in effect and the rung it comes from (#115) —
 * "10 min · organisation", "300 m · group “North”", "5 km/h · this unit".
 * A value changed here is set apart, so a form reads as a list of exceptions.
 */
export function EffectiveNote({ value, source, scope }: EffectiveNoteProps) {
  const { t } = useTranslation();
  const label = !source
    ? t('profileInheritance.source.SYSTEM')
    : source.own
      ? t(`profileInheritance.own.${scope}`)
      : source.scope === 'GROUP'
        ? t('profileInheritance.source.GROUP', { name: source.groupName ?? '' })
        : t(`profileInheritance.source.${source.scope}`);
  return (
    <p
      className={cn(
        'mt-1 text-xs',
        source?.own ? 'font-medium text-foreground' : 'text-muted-foreground'
      )}
    >
      {t('profileInheritance.effective', { value, source: label })}
    </p>
  );
}
