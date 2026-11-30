import { NAV_GLYPH } from '@routly/ui';
import { ChevronDown, ChevronUp, EyeOff, GripVertical, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NavEntry } from '@/components/layout/navItems';
import { cn } from '@/lib/utils';

/** A small square action inside a row; the coarse-pointer floor in base.css grows it on a phone. */
const ROW_ACTION =
  'flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground ' +
  'transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground disabled:opacity-30 ' +
  'disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-ring';

interface WorkspaceEditorProps {
  shown: NavEntry[];
  hidden: NavEntry[];
  onPlace: (to: string, index: number) => void;
  onMove: (to: string, delta: number) => void;
  onHide: (to: string) => void;
  onShow: (to: string) => void;
}

/**
 * The workspace while it is being arranged: rows drag into a new order, and
 * the arrows do the same from the keyboard. A row taken out waits under
 * Hidden, one click from coming back — nothing here deletes a screen, it only
 * takes it out of this person's rail.
 */
export function WorkspaceEditor({
  shown,
  hidden,
  onPlace,
  onMove,
  onHide,
  onShow,
}: WorkspaceEditorProps) {
  const { t } = useTranslation();
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const label = (entry: NavEntry) => t(`nav.${entry.labelKey}` as never);

  const finishDrag = () => {
    if (dragged !== null && target !== null) {
      const from = shown.findIndex((entry) => entry.to === dragged);
      // Dropping below its own slot counts the dragged row once too many.
      onPlace(dragged, target > from ? target - 1 : target);
    }
    setDragged(null);
    setTarget(null);
  };

  return (
    <>
      <ul onDragEnd={finishDrag}>
        {shown.map((entry, index) => {
          const Icon = entry.icon;
          return (
            <li
              key={entry.to}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                setDragged(entry.to);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                const box = event.currentTarget.getBoundingClientRect();
                setTarget(event.clientY < box.top + box.height / 2 ? index : index + 1);
              }}
              onDrop={(event) => event.preventDefault()}
              className={cn(
                'relative flex cursor-grab items-center gap-1.5 rounded-lg py-1 pr-1 pl-0.5 text-sm',
                'text-sidebar-foreground active:cursor-grabbing',
                dragged === entry.to && 'opacity-40',
                target === index && dragged && 'shadow-[0_-2px_0_var(--sidebar-primary)]',
                target === index + 1 &&
                  index === shown.length - 1 &&
                  dragged &&
                  'shadow-[0_2px_0_var(--sidebar-primary)]'
              )}
            >
              <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
              <Icon className={NAV_GLYPH} />
              <span className="min-w-0 flex-1 truncate">{label(entry)}</span>
              <button
                type="button"
                className={ROW_ACTION}
                disabled={index === 0}
                onClick={() => onMove(entry.to, -1)}
                aria-label={`${t('nav.moveUp')}: ${label(entry)}`}
              >
                <ChevronUp className="size-3.5" />
              </button>
              <button
                type="button"
                className={ROW_ACTION}
                disabled={index === shown.length - 1}
                onClick={() => onMove(entry.to, 1)}
                aria-label={`${t('nav.moveDown')}: ${label(entry)}`}
              >
                <ChevronDown className="size-3.5" />
              </button>
              <button
                type="button"
                className={ROW_ACTION}
                // The last row stays: a workspace with nothing in it has no way back to a screen.
                disabled={shown.length === 1}
                onClick={() => onHide(entry.to)}
                aria-label={`${t('nav.hideEntry')}: ${label(entry)}`}
                title={t('nav.hideEntry')}
              >
                <EyeOff className="size-3.5" />
              </button>
            </li>
          );
        })}
      </ul>

      {hidden.length > 0 ? (
        <>
          <p className="mt-2 px-2 py-1 text-2xs font-medium text-muted-foreground">
            {t('nav.editHidden')}
          </p>
          <ul>
            {hidden.map((entry) => {
              const Icon = entry.icon;
              return (
                <li
                  key={entry.to}
                  className="flex items-center gap-1.5 py-1 pr-1 pl-5 text-sm text-muted-foreground"
                >
                  <Icon className={NAV_GLYPH} />
                  <span className="min-w-0 flex-1 truncate">{label(entry)}</span>
                  <button
                    type="button"
                    className={ROW_ACTION}
                    onClick={() => onShow(entry.to)}
                    aria-label={`${t('nav.showEntry')}: ${label(entry)}`}
                    title={t('nav.showEntry')}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </>
  );
}
