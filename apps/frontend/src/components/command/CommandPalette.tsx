import { Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { CommandResults } from './CommandResults';
import { useCommandResults } from './useCommandResults';

/**
 * Go anywhere, from anywhere, by typing.
 *
 * The product had no way to reach a named thing. Twenty-odd screens, a fleet of
 * any size, and the only route to one truck was: work out which screen lists
 * it, navigate there, find the filter, type the plate, wait. Every instrument
 * product an operator has used — and every editor they have used — answers ⌘K
 * instead, and what it answers with is the thing they named.
 *
 * MOUNTED ONLY WHILE OPEN
 *
 * The shell renders this behind `isOpen` rather than passing the flag in, so
 * closing it unmounts the query, the highlight and the in-flight search
 * together. A palette that keeps its state is a palette that reopens showing
 * what the last person was looking for, and every effect that would have
 * cleared it is an effect this does not have.
 *
 * WHY THIS IS NOT `ModalShell`
 *
 * ModalShell centres its card and owns Escape. This one sits a fifth of the way
 * down the viewport, because a list that grows downwards from a centred box
 * grows off both edges of the screen; and it owns its own keys, because Escape
 * here has to clear the query before it closes the dialog. Both are differences
 * in behaviour rather than in looks, which is the line the shared shell draws.
 */

interface CommandPaletteProps {
  onClose: () => void;
  onNavigate: (to: string, params?: Record<string, string>) => void;
}

export function CommandPalette({ onClose, onNavigate }: CommandPaletteProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const { results, isFetching } = useCommandResults(query);
  const chosen = results[active];

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  /** A new query is a new list, so the highlight goes back to the top with it. */
  const changeQuery = (next: string) => {
    setQuery(next);
    setActive(0);
  };

  const choose = (to: string, params?: Record<string, string>) => {
    onNavigate(to, params);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      // Wraps, because a list this short is faster to walk round than to
      // reverse out of.
      setActive((current) => (current + step + results.length) % results.length);
      return;
    }
    if (event.key === 'Enter' && chosen) {
      event.preventDefault();
      choose(chosen.to, chosen.params);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      // Clear first, close second: somebody who typed the wrong thing wants the
      // box empty, not the dialog gone.
      if (query) changeQuery('');
      else onClose();
    }
  };

  const emptyMessage = isFetching ? t('common.loading') : t('command.noResults', { query });

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[18vh]">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-foreground/40 backdrop-blur-[1px]"
        aria-label={t('common.close')}
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        className={cn(
          'animate-enter relative flex w-full max-w-xl flex-col overflow-hidden rounded-xl',
          'border border-border bg-popover text-popover-foreground shadow-strong'
        )}
      >
        <h2 id={labelId} className="sr-only">
          {t('command.title')}
        </h2>

        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('command.placeholder')}
            aria-label={t('command.title')}
            // The combobox pattern: the input keeps focus and the list is
            // announced through it, so arrow keys never move the caret out of
            // the box the way roving focus would.
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={chosen ? `${listId}-${chosen.id}` : undefined}
            autoComplete="off"
            className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </div>

        <CommandResults
          listId={listId}
          results={results}
          activeIndex={active}
          emptyMessage={query ? emptyMessage : undefined}
          onHover={setActive}
          onChoose={(result) => choose(result.to, result.params)}
        />

        {/* A phone has no arrow keys and no Enter worth mentioning, and the
            row it would take is a row of results. */}
        <p className="hidden border-t border-border px-4 py-2 text-xs text-muted-foreground md:block">
          {t('command.hint')}
        </p>
      </div>
    </div>
  );
}
