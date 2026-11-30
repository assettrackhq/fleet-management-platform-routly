import type { UserRole } from '@routly/shared';
import { ROLE_RANK } from '@/hooks/useRole';
import { SIDEBAR_NAV } from './entries';
import type { NavNode } from './types';

/**
 * The rail as this user should see it: entries above their role are dropped,
 * and a group left with nothing in it disappears rather than opening onto an
 * empty list.
 */
export function visibleNav(
  role: UserRole | undefined,
  /** Absent means on: a module added later shows up without an opt-in. */
  modules: Record<string, boolean | undefined> = {}
): NavNode[] {
  const allowed = (entry: { minRole?: UserRole; module?: string }) =>
    (!entry.minRole || (role !== undefined && ROLE_RANK[role] >= ROLE_RANK[entry.minRole])) &&
    (!entry.module || modules[entry.module] !== false);

  return SIDEBAR_NAV.filter(allowed)
    .map((node) => (node.items ? { ...node, items: node.items.filter(allowed) } : node))
    .filter((node) => !node.items || node.items.length > 0);
}

/** The phone's bottom bar: the workspace entries marked for it, as this user may see them. */
export function barNav(
  role: UserRole | undefined,
  modules: Record<string, boolean | undefined> = {}
): NavNode[] {
  return visibleNav(role, modules).filter((node) => node.to && !node.items && node.isInBar);
}
