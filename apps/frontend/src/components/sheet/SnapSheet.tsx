import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { SHEET_SNAPS, type SheetSnap, useSnapSheet } from './useSnapSheet';

interface SnapSheetProps {
  label: string;
  header?: ReactNode;
  children: ReactNode;
  snap?: SheetSnap;
  onSnapChange?: (snap: SheetSnap) => void;
  peekHeight?: number;
  /** Space reserved for map controls above even the full snap. */
  topInset?: number;
  onHeightChange?: (height: number) => void;
  lockScroll?: boolean;
}

/** Non-modal: no backdrop or focus trap; only full-snap content can scroll. */
export function SnapSheet({
  label,
  header,
  children,
  snap: controlled,
  onSnapChange,
  peekHeight = 164,
  topInset = 64,
  onHeightChange,
  lockScroll = true,
}: SnapSheetProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  const id = useId();
  const [localSnap, setLocalSnap] = useState<SheetSnap>('peek');
  const [available, setAvailable] = useState(600);
  const snap = controlled ?? localSnap;
  const change = (next: SheetSnap) => {
    setLocalSnap(next);
    onSnapChange?.(next);
  };
  const full = Math.max(0, available - topInset);
  const peek = Math.min(peekHeight, full);
  const heights = { peek, half: Math.max(peek, full * 0.5), full };
  const { height, isDragging, dragProps } = useSnapSheet({ snap, onSnapChange: change, heights });

  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => setAvailable(parent.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);
  useEffect(() => onHeightChange?.(height), [height, onHeightChange]);
  useEffect(() => {
    if (!lockScroll) return;
    // Lock scrolling ancestors, including the shell's fallback scroller, and
    // restore their inline styles on unmount. The sheet's own scroller is inside.
    const ancestors: { element: HTMLElement; overflowY: string }[] = [];
    let element = ref.current?.parentElement;
    while (element) {
      if (/(auto|scroll)/.test(getComputedStyle(element).overflowY)) {
        ancestors.push({ element, overflowY: element.style.overflowY });
        element.style.overflowY = 'hidden';
      }
      element = element.parentElement;
    }
    return () => {
      for (const ancestor of ancestors) ancestor.element.style.overflowY = ancestor.overflowY;
    };
  }, [lockScroll]);

  return (
    <section
      ref={ref}
      aria-label={label}
      data-snap={snap}
      style={{ height }}
      className={cn(
        'absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-2xl border border-border bg-card text-card-foreground shadow-lg',
        'pl-[var(--safe-left)] pr-[var(--safe-right)]',
        !isDragging && 'transition-[height] duration-200 motion-reduce:transition-none'
      )}
    >
      <div className="shrink-0 touch-none" {...dragProps}>
        <button
          type="button"
          aria-label={t('replay.sheetHandle', { name: label })}
          aria-expanded={snap !== 'peek'}
          aria-controls={id}
          aria-description={t(`replay.sheet${snap}`)}
          className="flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-t-2xl focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => change(SHEET_SNAPS[(SHEET_SNAPS.indexOf(snap) + 1) % 3])}
          onKeyDown={(event) => {
            const direction = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
            if (!direction) return;
            event.preventDefault();
            change(SHEET_SNAPS[Math.max(0, Math.min(2, SHEET_SNAPS.indexOf(snap) + direction))]);
          }}
        >
          <span aria-hidden className="h-1 w-10 rounded-full bg-muted-foreground/40" />
          <span className="text-xs text-muted-foreground">{label}</span>
        </button>
        {header}
      </div>
      <div
        id={id}
        style={{
          overflowY: snap === 'full' ? 'auto' : 'hidden',
          touchAction: snap === 'full' ? 'pan-y' : 'none',
        }}
        className="min-h-0 flex-1 overscroll-contain"
        {...(snap === 'full' ? {} : dragProps)}
      >
        {children}
      </div>
    </section>
  );
}
