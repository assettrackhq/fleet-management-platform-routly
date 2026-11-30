import { DEMO_USER } from '../data';
import { fixtureUuid } from '../fixtureUuid';

/**
 * The demo's audit trail: what a save in this session changed, as the API's
 * timeline draws its `change` items. In memory, like the notes beside it.
 */

interface MockChange {
  targetType: string;
  targetId: string;
  at: string;
  changes: Record<string, { from: unknown; to: unknown }>;
}

let changes: MockChange[] = [];

/** Tests each start from a clean trail. */
export function resetRecordChanges(): void {
  changes = [];
}

/** Records the fields of `sent` that differ from `before`; nothing if none do. */
export function recordChange(
  targetType: string,
  targetId: string,
  before: Record<string, unknown>,
  sent: Record<string, unknown>
): void {
  const fields: MockChange['changes'] = {};
  for (const [key, to] of Object.entries(sent)) {
    if (JSON.stringify(before[key] ?? null) === JSON.stringify(to ?? null)) continue;
    fields[key] = { from: before[key] ?? null, to: to ?? null };
  }
  if (Object.keys(fields).length === 0) return;
  changes.push({ targetType, targetId, at: new Date().toISOString(), changes: fields });
}

/** The timeline items for one record's changes. */
export function changeItems(targetType: string, targetId: string) {
  return changes
    .filter((row) => row.targetType === targetType && row.targetId === targetId)
    .map((row, index) => ({
      id: fixtureUuid(`change:demo:${targetId}:${index}`),
      kind: 'change',
      at: row.at,
      actor: { type: 'USER', name: DEMO_USER.name },
      summary: `${DEMO_USER.name} updated ${Object.keys(row.changes).join(', ')}`,
      changes: row.changes,
    }));
}
