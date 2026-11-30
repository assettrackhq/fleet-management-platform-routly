import { BarChart3, LayoutDashboard, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { GridLayout, type Layout, type LayoutItem, useContainerWidth } from 'react-grid-layout';
import { useTranslation } from 'react-i18next';
import { GRID_COLS, GRID_MARGIN, GRID_ROW_HEIGHT, getVizSizing } from '../constants';
import { buildGridOverlayStyle, buildLayout } from '../gridLayout';
import type { CardConfig } from '../types';
import { KpiCard } from './KpiCard/KpiCard';
import 'react-grid-layout/css/styles.css';
import { Button, EmptyState as SharedEmptyState } from '@/components/ui';
import { useIsCompact } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

/** How wide and tall a card starts out when the cards flow rather than sit on the grid. */
function compactSlot(card: CardConfig) {
  if (card.vizType === 'singleNumber') return 'min-h-28 basis-36 sm:basis-44';
  const width = card.cardWidth ?? getVizSizing(card.vizType).defaultWidth;
  return cn('min-h-72', width <= 6 ? 'basis-80' : 'basis-full');
}

interface CardGridProps {
  cards: CardConfig[];
  isEditMode: boolean;
  pendingLayout: LayoutItem[];
  onLayoutChange: (layout: Layout) => void;
  onAdd: () => void;
  /** Lays out the starter board on an empty one. */
  onStart: () => void;
  onEdit: (config: CardConfig) => void;
  onDuplicate: (config: CardConfig) => void;
  onDelete: (id: string) => void;
  onToggleActive?: (config: CardConfig) => void;
}

export function CardGrid({
  cards,
  isEditMode,
  pendingLayout,
  onLayoutChange,
  onAdd,
  onStart,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleActive,
}: CardGridProps) {
  const isCompact = useIsCompact();

  if (!cards.length) return <EmptyState onAdd={onAdd} onStart={onStart} />;

  // A twelve-column grid you drag cards around is a desktop idea. Below the
  // width where twelve columns can carry a card there is no dragging, and the
  // cards flow in saved order instead: a number shares its row with the other
  // numbers, a half-width chart sits beside another when there is room for
  // both, a full-width one takes the row. One card per row left three single
  // figures each stretched across the screen.
  if (isCompact) {
    return (
      <div className="flex flex-wrap gap-3">
        {cards.map((card) => (
          // A grid cell, so the card stretches to the slot instead of
          // leaving a band of empty page under it.
          <div key={card.id} className={cn('grid min-w-0 grow', compactSlot(card))}>
            <KpiCard
              config={card}
              isEditMode={false}
              onEdit={onEdit}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onToggleActive={onToggleActive}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <FreeGrid
      cards={cards}
      isEditMode={isEditMode}
      pendingLayout={pendingLayout}
      onLayoutChange={onLayoutChange}
      onEdit={onEdit}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
      onToggleActive={onToggleActive}
    />
  );
}

type FreeGridProps = Omit<CardGridProps, 'onAdd' | 'onStart'>;

/**
 * The draggable twelve-column board. Its own component so the width
 * measurement mounts with the element it measures: the hook observes its ref
 * once, on mount, and a board that first rendered empty or still loading left
 * it observing nothing — every card laid out for 1200px whatever the window.
 */
function FreeGrid({
  cards,
  isEditMode,
  pendingLayout,
  onLayoutChange,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleActive,
}: FreeGridProps) {
  const { width, containerRef, mounted } = useContainerWidth({ initialWidth: 1200 });

  const baseLayout = useMemo(() => buildLayout(cards), [cards]);
  const layout = isEditMode && pendingLayout.length > 0 ? pendingLayout : baseLayout;

  const overlayStyle = useMemo(
    () => (isEditMode ? buildGridOverlayStyle(width) : undefined),
    [isEditMode, width]
  );

  return (
    <div ref={containerRef} style={overlayStyle} data-edit-mode={isEditMode || undefined}>
      {mounted && (
        <GridLayout
          layout={layout}
          width={width}
          gridConfig={{
            cols: GRID_COLS,
            rowHeight: GRID_ROW_HEIGHT,
            margin: GRID_MARGIN,
          }}
          dragConfig={{
            enabled: isEditMode,
            handle: '.drag-handle',
          }}
          resizeConfig={{
            enabled: isEditMode,
            handles: ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'],
          }}
          onLayoutChange={onLayoutChange}
        >
          {cards.map((card) => (
            <div key={card.id}>
              <KpiCard
                config={card}
                isEditMode={isEditMode}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onToggleActive={onToggleActive}
              />
            </div>
          ))}
        </GridLayout>
      )}
    </div>
  );
}

function EmptyState({ onAdd, onStart }: { onAdd: () => void; onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <SharedEmptyState
      icon={BarChart3}
      title={t('kpiBuilder.emptyTitle')}
      description={t('kpiBuilder.emptyHint')}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={onStart}>
            <LayoutDashboard className="h-4 w-4" />
            {t('kpiBuilder.useStarter')}
          </Button>
          <Button variant="outline" onClick={onAdd}>
            <Plus className="h-4 w-4" />
            {t('kpiBuilder.addCard')}
          </Button>
        </div>
      }
    />
  );
}
