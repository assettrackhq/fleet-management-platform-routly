import { type PointerEvent, useRef, useState } from 'react';

export type SheetSnap = 'peek' | 'half' | 'full';
export const SHEET_SNAPS: SheetSnap[] = ['peek', 'half', 'full'];

interface SnapOptions {
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  heights: Record<SheetSnap, number>;
}

/** Pointer capture starts only after movement, so rows and inputs keep their clicks. */
export function useSnapSheet({ snap, onSnapChange, heights }: SnapOptions) {
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const drag = useRef<{
    id: number;
    startY: number;
    startHeight: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = {
      id: event.pointerId,
      startY: event.clientY,
      startHeight: heights[snap],
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
      moved: false,
    };
    suppressClick.current = false;
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    const delta = active.startY - event.clientY;
    if (!active.moved && Math.abs(delta) < 5) return;
    if (!active.moved) event.currentTarget.setPointerCapture(event.pointerId);
    active.moved = true;
    const dt = event.timeStamp - active.lastTime;
    if (dt > 0) active.velocity = (active.lastY - event.clientY) / dt;
    active.lastY = event.clientY;
    active.lastTime = event.timeStamp;
    setDragHeight(Math.max(heights.peek, Math.min(heights.full, active.startHeight + delta)));
  };
  const finish = (event: PointerEvent<HTMLElement>, cancelled = false) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (active.moved) {
      suppressClick.current = true;
      if (!cancelled) {
        // Project a short fling, then choose the closest actual snap point.
        const velocity = event.timeStamp - active.lastTime < 100 ? active.velocity : 0;
        const projected = active.startHeight + active.startY - event.clientY + velocity * 180;
        onSnapChange(
          SHEET_SNAPS.reduce((nearest, point) =>
            Math.abs(heights[point] - projected) < Math.abs(heights[nearest] - projected)
              ? point
              : nearest
          )
        );
      }
    }
    setDragHeight(null);
  };

  return {
    height: dragHeight ?? heights[snap],
    isDragging: dragHeight !== null,
    dragProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event: PointerEvent<HTMLElement>) => finish(event),
      onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => finish(event, true),
      onClickCapture: (event: React.MouseEvent<HTMLElement>) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
