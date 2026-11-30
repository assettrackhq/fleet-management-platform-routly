import { createContext, type MouseEvent } from 'react';
import type { RecordType } from './recordHref';

/** A click the browser should keep: new tab, new window, download. */
export function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

/**
 * The screen that holds a record panel. `open` shows the record in it and
 * answers true, or answers false for a type this screen has no panel for.
 */
export interface RecordHost {
  open: (type: RecordType, id: string) => boolean;
}

export const RecordHostContext = createContext<RecordHost | null>(null);
