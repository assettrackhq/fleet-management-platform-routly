import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';
import { useRole } from '@/hooks';
import {
  createKpiCard,
  deleteKpiCard,
  getKpiBoard,
  type KpiCardRecord,
  saveKpiLayout,
  updateKpiCard,
} from '@/lib/api';
import type { CardConfig, CardGridPosition } from './types';
import { clearLocalCards, loadCards } from './utils';

const boardKey = ['kpi', 'board'] as const;

/**
 * The board, from the server.
 *
 * Two halves stored apart and reassembled here: the cards belong to the
 * organisation, the grid positions to the person looking at them. The page
 * still works in `CardConfig`, which carries both, so the split is invisible
 * above this hook.
 */
export function useKpiBoard() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: boardKey, queryFn: getKpiBoard });
  const migrated = useRef(false);

  // A deactivated card is gone for everyone who cannot turn it back on; a
  // manager keeps seeing it, dimmed, or the switch would be one-way.
  const { isAtLeast } = useRole();
  const canConfigure = isAtLeast('MANAGER');

  const cards = useMemo<CardConfig[]>(() => {
    if (!data) return [];
    const layout = (data.layout ?? {}) as Record<string, CardGridPosition>;
    return data.data
      .filter((record) => canConfigure || record.isActive)
      .map((record) => toCardConfig(record, layout[record.id]));
  }, [data, canConfigure]);

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: boardKey }),
    [queryClient]
  );

  const persist = useMutation({
    mutationFn: async (next: CardConfig[]) => {
      const existing = new Map((data?.data ?? []).map((record) => [record.id, record]));

      // Deletions first: a card removed and another added in the same save
      // should not briefly leave the board longer than the user made it.
      await Promise.all(
        [...existing.keys()]
          .filter((id) => !next.some((card) => card.id === id))
          .map((id) => deleteKpiCard(id))
      );

      const saved = await Promise.all(
        next.map((card, index) =>
          existing.has(card.id)
            ? updateKpiCard(card.id, {
                title: card.title,
                config: toConfig(card),
                position: index,
                isActive: card.isActive ?? true,
              })
            : createKpiCard({ title: card.title, config: toConfig(card), position: index })
        )
      );

      await saveKpiLayout(collectLayout(withServerIds(next, saved)));
    },
    onSuccess: invalidate,
  });

  /**
   * Boards written before this existed live in one browser's storage. Pushed up
   * once, on a board the server says is empty, then cleared — so opening the
   * page on a second machine does not resurrect them.
   */
  const migrateLocalBoard = useCallback(async () => {
    if (migrated.current || isLoading || !data) return;
    migrated.current = true;

    if (data.data.length > 0) return;
    const local = loadCards();
    if (local.length === 0) return;

    const created = await Promise.all(
      local.map((card, index) =>
        createKpiCard({ title: card.title, config: toConfig(card), position: index })
      )
    );
    await saveKpiLayout(collectLayout(withServerIds(local, created)));
    clearLocalCards();
    await invalidate();
  }, [data, isLoading, invalidate]);

  return {
    cards,
    canConfigure,
    isLoading,
    saveCards: (next: CardConfig[]) => persist.mutate(next),
    isSaving: persist.isPending,
    migrateLocalBoard,
  };
}

/** Everything the builder owns; identity, placement and the switch live apart. */
function toConfig(card: CardConfig): Record<string, unknown> {
  const { id: _id, gridPosition: _gridPosition, isActive: _isActive, ...config } = card;
  return config;
}

function toCardConfig(record: KpiCardRecord, gridPosition?: CardGridPosition): CardConfig {
  return {
    ...(record.config as Omit<CardConfig, 'id' | 'gridPosition'>),
    title: record.title,
    id: record.id,
    isActive: record.isActive,
    gridPosition,
  };
}

/**
 * The layout is keyed by card id, and a card made in this save only has the
 * id the browser gave it until the server answers with its own. Keyed by the
 * browser's, every new card's placement was saved against an id that no
 * longer existed and the board reflowed on the next load.
 */
function withServerIds(cards: CardConfig[], saved: KpiCardRecord[]): CardConfig[] {
  return cards.map((card, index) => ({ ...card, id: saved[index]?.id ?? card.id }));
}

function collectLayout(cards: CardConfig[]): Record<string, CardGridPosition> | null {
  const entries = cards
    .filter((card): card is CardConfig & { gridPosition: CardGridPosition } =>
      Boolean(card.gridPosition)
    )
    .map((card) => [card.id, card.gridPosition] as const);
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}
