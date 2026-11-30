import { useState } from 'react';
import { useDeleteAnalysisProfile, useProfileInheritance, useUpsertAnalysisProfile } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import type { AnalysisProfileKind, FieldSource, ProfileTarget } from '@/lib/api';
import { layerDiff } from './layerDiff';

/** Where a value shown at a rung comes from: a rung above it, or this rung's own change. */
export type ShownSource = { own: true } | ({ own: false } & FieldSource);

const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

/**
 * Editing one rung of a profile (#115) — the organisation's, a group's or a
 * unit's: what it inherits, a draft on top, and a save that stores only what
 * differs. "Use the inherited values" removes the rung's own layer outright,
 * so a later change above reaches it again. Every field can say where its
 * value comes from.
 */
export function useProfileLayer<TConfig extends object>(
  kind: AnalysisProfileKind,
  target: ProfileTarget
) {
  const { data, isLoading } = useProfileInheritance<TConfig>(kind, target);
  const upsert = useUpsertAnalysisProfile();
  const remove = useDeleteAnalysisProfile();

  const current = data?.config;
  const inherited = data?.inherited;
  const hasOwn = Object.keys(data?.own?.config ?? {}).length > 0;

  const [draft, setDraft] = useState<TConfig | undefined>(current);
  const [inherit, setInherit] = useState(!hasOwn);
  useResetOnChange([JSON.stringify(current), hasOwn], () => {
    setDraft(current);
    setInherit(!hasOwn);
  });

  const shown = inherit ? inherited : draft;
  const diff = draft && inherited && !inherit ? layerDiff(draft, inherited) : {};

  const sourceOf = (key: keyof TConfig & string): ShownSource | undefined => {
    if (!inherit && draft && inherited && differs(draft[key], inherited[key])) return { own: true };
    const source = data?.inheritedSources[key];
    return source ? { own: false, ...source } : undefined;
  };

  const save = async () => {
    const own = data?.own;
    if (Object.keys(diff).length === 0) {
      if (own) await remove.mutateAsync(own.id);
      return;
    }
    await upsert.mutateAsync({
      kind,
      scope: target.scope,
      ...(target.scope === 'GROUP' ? { groupId: target.groupId } : {}),
      ...(target.scope === 'VEHICLE' ? { vehicleId: target.vehicleId } : {}),
      config: diff as Record<string, unknown>,
    });
  };

  return {
    isLoading,
    shown,
    inherited,
    inherit,
    setInherit: (next: boolean) => {
      setInherit(next);
      if (next) setDraft(inherited);
    },
    setField: <K extends keyof TConfig>(key: K, value: TConfig[K]) =>
      setDraft((previous) => (previous ? { ...previous, [key]: value } : previous)),
    sourceOf,
    save,
    isSaving: upsert.isPending || remove.isPending,
    isDirty: inherit !== !hasOwn || (!inherit && differs(draft, current)),
    customised: Object.keys(diff).length,
    resetToInherited: () => setDraft(inherited),
    cancel: () => {
      setDraft(current);
      setInherit(!hasOwn);
    },
  };
}

/** A rung being edited, as `useProfileLayer` gives it. */
export type ProfileLayer<TConfig extends object> = ReturnType<typeof useProfileLayer<TConfig>>;
