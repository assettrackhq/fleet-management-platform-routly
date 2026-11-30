/**
 * Service plans, in the demo.
 *
 * Six plans across the first four vehicles, arranged so the screen shows the
 * three standings at once: one truck past its oil change, one close to it, and
 * the rest with room to run. Everything is in memory, so completing a service
 * in the demo really does move the plan and really does add a history row.
 *
 * This file is the fleet's state and `types.ts` its shapes; `standing.ts` is
 * the arithmetic, and `plans.ts` / `records.ts` / `files.ts` the endpoints
 * that read and move it.
 */

export { ago, DAY_MS } from './demoClock';
export { plans } from './planData';
export { records } from './recordData';
