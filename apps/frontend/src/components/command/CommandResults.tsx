import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { CommandResult } from './types';

/**
 * The grouped list under the palette's input.
 *
 * The results arrive flat and already in order, because the highlight is a
 * single index into a single list — arrow keys have to walk from the last
 * vehicle straight into the first driver, and a list of lists cannot do that
 * without the arithmetic leaking into the key handler. The headings are drawn
 * where the group changes, which is the same information without the nesting.
 *
 * Divs rather than `ul`/`li`/`button`: in the combobox pattern the options are
 * not focusable and not a list — the input holds focus throughout and names the
 * highlighted option through `aria-activedescendant`. A real `button` here would
 * put every result in the tab order, which is the behaviour the pattern exists
 * to avoid.
 */

const GROUP_LABELS = {
  vehicles: 'common.vehicles',
  drivers: 'common.drivers',
  pages: 'command.pages',
} as const;

interface CommandResultsProps {
  listId: string;
  results: CommandResult[];
  activeIndex: number;
  /** Shown in place of the list: loading, or nothing matched. */
  emptyMessage?: string;
  onHover: (index: number) => void;
  onChoose: (result: CommandResult) => void;
}

export function CommandResults({
  listId,
  results,
  activeIndex,
  emptyMessage,
  onHover,
  onChoose,
}: CommandResultsProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  // Arrow keys move an index, not the focus, so nothing scrolls the highlighted
  // row into view on its own — the list has to do it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the index is the trigger; the DOM carries which row it is.
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (results.length === 0) {
    return emptyMessage ? (
      <p className="px-4 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>
    ) : null;
  }

  return (
    <div
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label={t('command.title')}
      className="max-h-80 overflow-y-auto p-1"
    >
      {results.map((result, index) => {
        const isFirstOfGroup = index === 0 || results[index - 1].group !== result.group;
        const isActive = index === activeIndex;
        const Icon = result.icon;

        return (
          <div key={result.id}>
            {isFirstOfGroup && (
              <div
                // Presentational: a heading inside a listbox is not an option,
                // and announcing it as one would count it in "3 of 14".
                role="presentation"
                className="px-3 pt-3 pb-1 text-2xs font-medium text-muted-foreground"
              >
                {t(GROUP_LABELS[result.group])}
              </div>
            )}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard path is the input's onKeyDown — an unfocusable option never receives a key event */}
            <div
              id={`${listId}-${result.id}`}
              role="option"
              // -1, not 0: the option is a target for `aria-activedescendant`
              // and for `scrollIntoView`, never a tab stop. The input is the
              // only focusable thing in the dialog.
              tabIndex={-1}
              aria-selected={isActive}
              data-active={isActive}
              // Pointer, not focus: moving the mouse over a row must not steal
              // focus from the input the person is still typing into. Keyboard
              // selection is the input's `onKeyDown`, so this needs none.
              onMouseMove={() => onHover(index)}
              onClick={() => onChoose(result)}
              className={cn(
                // The chosen row on `--muted`, as the rail marks its active
                // entry: neutral, so the plate in `text-muted-foreground` keeps
                // the plain-surface contrast it has on every other row.
                'flex h-control-lg cursor-pointer items-center gap-2.5 rounded-lg px-3',
                isActive ? 'bg-muted text-foreground' : 'text-foreground'
              )}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {/* The name keeps its width and the description gives way: on a
                  phone a hint squeezed "Events" to "E…" and "Maintenance" out. */}
              <span className="max-w-full min-w-0 flex-none truncate text-sm">{result.label}</span>
              {result.detail && (
                <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">
                  {result.detail}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
