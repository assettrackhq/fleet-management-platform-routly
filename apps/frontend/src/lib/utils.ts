/**
 * Re-exported so the fifty-odd files that import `cn` from here keep working.
 *
 * The function itself lives in `@routly/ui` with the components that need it.
 * It was written out a third time in each application — the same two lines, so
 * the copies never disagreed, but three of anything is three places to change
 * and one of them will be missed.
 */
export { cn } from '@routly/ui';
