import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Eye, LayoutGrid, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, MENU_CONTENT, MENU_ITEM } from '@/components/ui';
import { useIsCompact } from '@/hooks/useMediaQuery';
import type { PageBoardState } from './usePageBoard';

/**
 * The header's controls for a board: one button while the screen is in use,
 * and the arranging controls in place of the screen's own actions while it is
 * being arranged. Not offered on a phone, where the blocks only stack.
 */
export function BoardControls({ board }: { board: PageBoardState }) {
  const { t } = useTranslation();
  const isCompact = useIsCompact();

  if (isCompact) return null;

  if (!board.isEditing) {
    return (
      <Button variant="outline" onClick={board.enter}>
        <LayoutGrid className="h-4 w-4" />
        {t('board.customize')}
      </Button>
    );
  }

  return (
    <>
      <span className="mr-1 hidden text-sm text-muted-foreground xl:inline">
        {t('board.editingHint')}
      </span>
      {board.hiddenBlocks.length > 0 && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="outline">
              <Eye className="h-4 w-4" />
              {t('board.addBack', { count: board.hiddenBlocks.length })}
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className={MENU_CONTENT} sideOffset={5} align="end">
              {board.hiddenBlocks.map((block) => (
                <DropdownMenu.Item
                  key={block.id}
                  onSelect={() => board.show(block.id)}
                  className={MENU_ITEM}
                >
                  {block.title}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
      <Button variant="ghost" onClick={board.reset}>
        <RotateCcw className="h-4 w-4" />
        {t('board.reset')}
      </Button>
      <Button variant="ghost" onClick={board.cancel}>
        <X className="h-4 w-4" />
        {t('common.cancel')}
      </Button>
      <Button onClick={board.save} disabled={board.isSaving}>
        <Check className="h-4 w-4" />
        {t('board.save')}
      </Button>
    </>
  );
}
