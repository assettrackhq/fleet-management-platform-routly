import type { ReactNode } from 'react';

export interface BoardBlock {
  /** Stable across releases: it is the key a saved layout is written under. */
  id: string;
  /** Named in the "add back" menu and on the block while it is being arranged. */
  title: string;
  content: ReactNode;
  /** The default cell on the twelve-column grid: x, y, width, height in rows. */
  at: [x: number, y: number, w: number, h: number];
  minW?: number;
  minH?: number;
}
