import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Copy, Eye, EyeOff, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  MENU_CONTENT,
  MENU_ITEM,
  MENU_ITEM_DESTRUCTIVE,
  MENU_SEPARATOR,
} from '@/components/ui';

interface CardMenuProps {
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Absent for anyone who may not switch a card off for the whole fleet. */
  onToggleActive?: () => void;
  isActive: boolean;
}

/** The card's "…" menu. Radix owns focus, Escape and the dismissing click. */
export function CardMenu({
  onEdit,
  onDuplicate,
  onDelete,
  onToggleActive,
  isActive,
}: CardMenuProps) {
  const { t } = useTranslation();
  const ToggleIcon = isActive ? EyeOff : Eye;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          // Pulled into the title's line so the menu does not make the
          // header taller than the title it sits beside.
          className="-my-1.5 -mr-1.5 shrink-0"
          aria-label={t('kpiBuilder.cardMenu')}
        >
          <MoreVertical className="w-4 h-4" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={`${MENU_CONTENT} w-44`} sideOffset={5} align="end">
          <DropdownMenu.Item onSelect={onEdit} className={MENU_ITEM}>
            <Pencil className="w-3.5 h-3.5" />
            {t('common.edit')}
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onDuplicate} className={MENU_ITEM}>
            <Copy className="w-3.5 h-3.5" />
            {t('kpiBuilder.duplicate')}
          </DropdownMenu.Item>
          {onToggleActive ? (
            <DropdownMenu.Item onSelect={onToggleActive} className={MENU_ITEM}>
              <ToggleIcon className="w-3.5 h-3.5" />
              {isActive ? t('kpiBuilder.hideForFleet') : t('kpiBuilder.showForFleet')}
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Separator className={MENU_SEPARATOR} />
          <DropdownMenu.Item onSelect={onDelete} className={MENU_ITEM_DESTRUCTIVE}>
            <Trash2 className="w-3.5 h-3.5" />
            {t('common.delete')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
