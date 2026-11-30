import type { GroupTreeNode } from '@/lib/api';

/**
 * Depth-first walk of the group tree, indented so the hierarchy survives a flat
 * `<select>`. Nesting is what makes a group filter usable on a real fleet —
 * "Sweden" under "Nordics" is a different answer from "Sweden" on its own.
 */
export function flattenGroups(
  nodes: GroupTreeNode[],
  depth = 0
): { value: string; label: string }[] {
  return nodes.flatMap((node) => [
    { value: node.id, label: `${'  '.repeat(depth)}${node.name} (${node.vehicleCount})` },
    ...flattenGroups(node.children ?? [], depth + 1),
  ]);
}
