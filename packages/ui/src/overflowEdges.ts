import { type RefObject, useEffect } from 'react';

/**
 * Marks a scroll box with `data-overflow-start` / `data-overflow-end` while
 * content is hidden past that edge, which `.edge-fade` / `.edge-fade-y` in
 * `base.css` turn into a fade. A strip that cuts a tab to "Te…" with no
 * scrollbar (touch hides it) otherwise gives no sign that there is more.
 */
export function useOverflowEdges(ref: RefObject<HTMLElement | null>, axis: 'x' | 'y' = 'x') {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const pos = axis === 'x' ? Math.abs(el.scrollLeft) : el.scrollTop;
      const size = axis === 'x' ? el.clientWidth : el.clientHeight;
      const total = axis === 'x' ? el.scrollWidth : el.scrollHeight;
      el.toggleAttribute('data-overflow-start', pos > 1);
      el.toggleAttribute('data-overflow-end', pos + size < total - 1);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    for (const child of Array.from(el.children)) observer?.observe(child);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [ref, axis]);
}

/**
 * Scrolls `item` to the middle of its sideways strip, moving the strip only —
 * `scrollIntoView` would move the page too.
 */
export function centreInStrip(strip: HTMLElement, item: HTMLElement) {
  if (strip.scrollWidth <= strip.clientWidth || typeof strip.scrollBy !== 'function') return;
  const box = strip.getBoundingClientRect();
  const rect = item.getBoundingClientRect();
  strip.scrollBy({ left: rect.left - box.left - (box.width - rect.width) / 2 });
}
