import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useUpsertAnalysisProfile } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import type { AnalysisProfileKind } from '@/lib/api';

interface UseProfileFormArgs<TConfig> {
  kind: AnalysisProfileKind;
  /** What the fleet resolves to today: the defaults with its own layer applied. */
  effective: TConfig | undefined;
  /** What it would resolve to with nothing configured. */
  defaults: TConfig | undefined;
}

/**
 * Editing state for one profile form.
 *
 * Only the fields that differ from the defaults are sent. A layer is a diff,
 * not a snapshot — saving the whole object would freeze today's defaults into
 * the fleet's configuration, so a later correction to a shipped default would
 * never reach anyone who had opened this page once.
 */
export function useProfileForm<TConfig extends object>({
  kind,
  effective,
  defaults,
}: UseProfileFormArgs<TConfig>) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<TConfig | null>(null);
  const upsert = useUpsertAnalysisProfile();

  useResetOnChange([effective], () => setDraft(effective ? { ...effective } : null));

  const changed = useMemo(() => {
    if (!draft || !defaults) return {} as Partial<TConfig>;
    const diff: Record<string, unknown> = {};
    const current = draft as Record<string, unknown>;
    const shipped = defaults as Record<string, unknown>;
    for (const key of Object.keys(current)) {
      if (JSON.stringify(current[key]) !== JSON.stringify(shipped[key])) {
        diff[key] = current[key];
      }
    }
    return diff as Partial<TConfig>;
  }, [draft, defaults]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(effective),
    [draft, effective]
  );

  const setField = <K extends keyof TConfig>(key: K, value: TConfig[K]) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  };

  const save = async () => {
    try {
      await upsert.mutateAsync({
        kind,
        scope: 'ORGANIZATION',
        config: changed as Record<string, unknown>,
      });
      toast.success(t('analysisSettings.common.saved'));
    } catch (error) {
      // The API validates the whole resolved profile, so it is the only thing
      // that knows a band is now the wrong way round. Show what it said.
      const message =
        error instanceof Error && error.message
          ? error.message
          : t('analysisSettings.common.saveFailed');
      toast.error(message);
    }
  };

  const resetToDefaults = () => setDraft(defaults ? { ...defaults } : null);

  return {
    draft,
    setField,
    save,
    resetToDefaults,
    isDirty,
    isSaving: upsert.isPending,
    changedCount: Object.keys(changed).length,
  };
}
