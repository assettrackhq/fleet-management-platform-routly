import { EyeOff, GripVertical } from 'lucide-react';
import { useMemo } from 'react';
import { GridLayout, useContainerWidth } from 'react-grid-layout';
import { useTranslation } from 'react-i18next';
import 'react-grid-layout/css/styles.css';
import { useIsCompact } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import {
  BOARD_COLS,
  BOARD_MARGIN,
  BOARD_ROW_HEIGHT,
  gridOverlayStyle,
  readingOrder,
} from './layout';
import type { BoardBlock } from './types';
import type { PageBoardState } from './usePageBoard';

interface PageBoardProps {
  blocks: BoardBlock[];
  board: PageBoardState;
}

/**
 * A screen's blocks on a twelve-column grid that its viewer can rearrange.
 *
 * Each block fills its cell: a chart grows into the height it is given, a
 * list scrolls inside it. On a phone there is no grid to drag on, so the
 * blocks stack in the order they read on the grid, at their natural height.
 */
export function PageBoard({ blocks, board }: PageBoardProps) {
  const isCompact = useIsCompact();
  const byId = useMemo(() => new Map(blocks.map((block) => [block.id, block])), [blocks]);

  if (isCompact) {
    return (
      <div className="flex flex-col gap-3">
        {readingOrder(board.items).map((entry) => (
          <div key={entry.i} className="min-w-0">
            {byId.get(entry.i)?.content}
          </div>
        ))}
      </div>
    );
  }

  return <FreeBoard byId={byId} board={board} />;
}

/**
 * Its own component so the width measurement mounts with the element it
 * measures — the same reason the dashboard's grid is split out.
 */
function FreeBoard({ byId, board }: { byId: Map<string, BoardBlock>; board: PageBoardState }) {
  const { width, containerRef, mounted } = useContainerWidth({ initialWidth: 1200 });
  const { isEditing } = board;

  return (
    <div
      ref={containerRef}
      style={isEditing ? gridOverlayStyle(width) : undefined}
      className={cn(isEditing && 'rounded-lg')}
    >
      {mounted && (
        <GridLayout
          layout={board.items}
          width={width}
          gridConfig={{
            cols: BOARD_COLS,
            rowHeight: BOARD_ROW_HEIGHT,
            margin: BOARD_MARGIN,
            containerPadding: [0, 0],
          }}
          dragConfig={{ enabled: isEditing, cancel: '.board-no-drag' }}
          resizeConfig={{ enabled: isEditing, handles: ['s', 'e', 'w', 'se', 'sw'] }}
          onLayoutChange={board.updateLayout}
        >
          {board.items.map((entry) => {
            const block = byId.get(entry.i);
            if (!block) return <div key={entry.i} />;
            return (
              <div key={entry.i} className="relative">
                {/* The block draws its own card; the cell only gives it a height. */}
                <div className="h-full min-h-0 [&>*]:h-full">{block.content}</div>
                {isEditing && <EditChrome block={block} onHide={() => board.hide(block.id)} />}
              </div>
            );
          })}
        </GridLayout>
      )}
    </div>
  );
}

/**
 * Laid over a block while the board is arranged: the whole block is the drag
 * handle, and the cover keeps a click on a link or a chart from doing what it
 * would do on the finished screen.
 */
function EditChrome({ block, onHide }: { block: BoardBlock; onHide: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="absolute inset-0 cursor-move rounded-lg bg-background/55 ring-2 ring-accent/50 ring-inset">
      <div className="flex items-center justify-between gap-2 p-2">
        <span className="flex min-w-0 items-center gap-1.5 rounded-md bg-card px-2 py-1 text-xs font-medium text-foreground shadow-xs">
          <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{block.title}</span>
        </span>
        <button
          type="button"
          onClick={onHide}
          aria-label={t('board.hide', { name: block.title })}
          title={t('board.hide', { name: block.title })}
          className="board-no-drag flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground shadow-xs transition-colors hover:text-foreground"
        >
          <EyeOff className="size-4" />
        </button>
      </div>
    </div>
  );
}
