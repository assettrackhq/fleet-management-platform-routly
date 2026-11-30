import { noteHandlers } from './recordNotes';
import { timelineHandlers } from './recordTimeline';

/**
 * Notes and timelines over the demo fleet.
 *
 * The store is in memory: a note written in the demo lasts the session,
 * which is the honest scope for invented data. The timeline merges the same
 * sources as the API — creation, changes, notes, moments — minus the audit
 * rows, which the demo has no writers for; a trip still shows its start and
 * end so the shape stays the one the screen renders.
 */

export { countNotes, resetRecordNotes } from './recordNotes';

export const recordHandlers = [...noteHandlers, ...timelineHandlers];
