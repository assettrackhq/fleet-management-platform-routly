import { PageLayoutsSchema } from '@routly/shared';
import { useCallback, useMemo, useState } from 'react';
import type { Layout, LayoutItem } from 'react-grid-layout';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useUpdateUserPreferences, useUserPreferences } from '@/hooks/useUserPreferences';
import { bottomOf, defaultItem, resolveLayout, toPageLayout } from './layout';
import type { BoardBlock } from './types';

interface Draft {
  items: LayoutItem[];
  hidden: string[];
}

/**
 * One screen's arrangement, stored with this person's other preferences.
 *
 * Arranging works on a draft, the way the dashboard does: nothing is written
 * until Save, and Cancel puts the screen back as it was. Hiding a block and
 * putting one back are part of the draft too.
 */
export function usePageBoard(page: string, blocks: BoardBlock[]) {
  const { t } = useTranslation();
  const { data: preferences } = useUserPreferences();
  const updatePreferences = useUpdateUserPreferences();
  const [draft, setDraft] = useState<Draft | null>(null);

  const layouts = useMemo(() => {
    const parsed = PageLayoutsSchema.safeParse(preferences?.pageLayouts);
    return parsed.success ? parsed.data : null;
  }, [preferences?.pageLayouts]);
  const saved = layouts?.[page];
  const resolved = useMemo(() => resolveLayout(blocks, saved), [blocks, saved]);
  const current = draft ?? resolved;

  const enter = useCallback(() => setDraft(resolved), [resolved]);
  const cancel = useCallback(() => setDraft(null), []);

  const save = useCallback(() => {
    if (!draft) return;
    const pageLayouts = {
      ...(layouts ?? {}),
      [page]: toPageLayout(draft.items, draft.hidden),
    };
    updatePreferences.mutate(
      { pageLayouts },
      {
        onSuccess: () => setDraft(null),
        onError: () => toast.error(t('board.saveFailed')),
      }
    );
  }, [draft, page, layouts, updatePreferences, t]);

  const reset = useCallback(
    () => setDraft({ items: blocks.map(defaultItem), hidden: [] }),
    [blocks]
  );

  const updateLayout = useCallback((layout: Layout) => {
    setDraft((prev) => (prev ? { ...prev, items: [...layout] } : prev));
  }, []);

  const hide = useCallback((id: string) => {
    setDraft((prev) =>
      prev
        ? { items: prev.items.filter((entry) => entry.i !== id), hidden: [...prev.hidden, id] }
        : prev
    );
  }, []);

  const show = useCallback(
    (id: string) => {
      const block = blocks.find((candidate) => candidate.id === id);
      if (!block) return;
      setDraft((prev) =>
        prev
          ? {
              items: [...prev.items, { ...defaultItem(block), x: 0, y: bottomOf(prev.items) }],
              hidden: prev.hidden.filter((hiddenId) => hiddenId !== id),
            }
          : prev
      );
    },
    [blocks]
  );

  return {
    items: current.items,
    hiddenBlocks: blocks.filter((block) => current.hidden.includes(block.id)),
    isEditing: draft !== null,
    isSaving: updatePreferences.isPending,
    enter,
    cancel,
    save,
    reset,
    hide,
    show,
    updateLayout,
  };
}

export type PageBoardState = ReturnType<typeof usePageBoard>;
