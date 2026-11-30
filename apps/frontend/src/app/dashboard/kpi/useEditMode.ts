import { useCallback, useMemo, useRef, useState } from 'react';
import type { Layout, LayoutItem } from 'react-grid-layout';
import { applyLayoutToCards, buildLayout, mergeLayout } from './gridLayout';
import type { CardConfig } from './types';

interface UseEditModeArgs {
  cards: CardConfig[];
  onSave: (cards: CardConfig[]) => void;
}

export function useEditMode({ cards, onSave }: UseEditModeArgs) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [pendingLayout, setPendingLayout] = useState<LayoutItem[]>([]);
  const snapshotRef = useRef<LayoutItem[]>([]);

  const enter = useCallback(() => {
    const current = buildLayout(cards);
    snapshotRef.current = current;
    setPendingLayout(current);
    setIsEditMode(true);
  }, [cards]);

  const cancel = useCallback(() => {
    setPendingLayout([]);
    snapshotRef.current = [];
    setIsEditMode(false);
  }, []);

  const save = useCallback(() => {
    const updated = applyLayoutToCards(cards, pendingLayout);
    onSave(updated);
    setPendingLayout([]);
    snapshotRef.current = [];
    setIsEditMode(false);
  }, [cards, pendingLayout, onSave]);

  const updateLayout = useCallback((layout: Layout) => {
    setPendingLayout([...layout]);
  }, []);

  const effectiveLayout = useMemo(() => {
    if (!isEditMode || pendingLayout.length === 0) return pendingLayout;
    return mergeLayout(cards, pendingLayout);
  }, [isEditMode, cards, pendingLayout]);

  return { isEditMode, pendingLayout: effectiveLayout, enter, cancel, save, updateLayout };
}
