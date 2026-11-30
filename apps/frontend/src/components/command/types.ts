import type { LucideIcon } from 'lucide-react';

/**
 * One thing the palette can take you to.
 *
 * `to` and `params` rather than a pre-built href: every destination here is a
 * router route, and handing the router a string would lose the type checking on
 * the path that the rest of the app gets for free.
 */
export interface CommandResult {
  /** Stable across renders — it is the key and the active-descendant id. */
  id: string;
  label: string;
  /** The line under the label: a plate, a group, what the screen is for. */
  detail?: string;
  icon: LucideIcon;
  to: string;
  params?: Record<string, string>;
  /** Which heading it files under. */
  group: 'vehicles' | 'drivers' | 'pages';
}
