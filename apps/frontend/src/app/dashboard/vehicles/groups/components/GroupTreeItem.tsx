import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, MENU_CONTENT, MENU_ITEM, MENU_ITEM_DESTRUCTIVE } from '@/components/ui';
import type { GroupTreeNode } from '@/lib/api/groups';
import { cn } from '@/lib/utils';

interface GroupTreeItemProps {
  node: GroupTreeNode;
  level: number;
  /** False when no group has children: then no row needs a toggle, nor room for one. */
  nested: boolean;
  onEdit: (node: GroupTreeNode) => void;
  onDelete: (node: GroupTreeNode) => void;
}

export function GroupTreeItem({ node, level, nested, onEdit, onDelete }: GroupTreeItemProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(level === 0);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div>
      <div
        className="flex items-center gap-2 px-3 py-2 hover:bg-secondary/50 rounded-md transition-colors"
        style={{ paddingLeft: `${12 + level * 20}px` }}
      >
        {nested && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsExpanded(!isExpanded)}
            className={cn(!hasChildren && 'invisible')}
            disabled={!hasChildren}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? t('vehicles.collapseGroup') : t('vehicles.expandGroup')}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            )}
          </Button>
        )}

        <FolderTree className="w-4 h-4 text-accent/70" />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground truncate">{node.name}</span>
            {node.vehicleCount > 0 && (
              <Badge variant="secondary">
                {node.vehicleCount} {t('common.vehicleUnit', { count: node.vehicleCount })}
              </Badge>
            )}
          </div>
          {node.description && (
            <p className="text-xs text-muted-foreground truncate">{node.description}</p>
          )}
        </div>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('vehicles.groupActionsMenu')}>
              <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className={MENU_CONTENT} sideOffset={4} align="end">
              <DropdownMenu.Item className={MENU_ITEM} onSelect={() => onEdit(node)}>
                <Pencil className="w-4 h-4" />
                {t('common.edit')}
              </DropdownMenu.Item>
              <DropdownMenu.Item className={MENU_ITEM_DESTRUCTIVE} onSelect={() => onDelete(node)}>
                <Trash2 className="w-4 h-4" />
                {t('common.delete')}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <GroupTreeItem
              key={child.id}
              node={child}
              level={level + 1}
              nested
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
