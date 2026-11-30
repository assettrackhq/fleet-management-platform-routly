/** Where the violation log kept its column choice before it moved to preferences. */
const VIOLATIONS_KEY = 'routly:violations-columns';

/** The log's columns in its own order — the order the saved choice is read back in. */
const VIOLATION_COLUMNS = [
  'begin',
  'end',
  'vehicle',
  'driver',
  'criterion',
  'duration',
  'magnitude',
  'distance',
  'weight',
  'cost',
  'fromAddr',
  'toAddr',
];

/**
 * A choice a table stored in this browser before its columns moved to the
 * user's preferences, as the visible keys in order — or undefined when there
 * is none. Read until the first save, which the preference then outranks, so
 * nobody loses the arrangement they already made.
 */
export function legacyTableColumns(tableId: string): string[] | undefined {
  if (tableId !== 'violations') return undefined;
  try {
    const raw = globalThis.localStorage?.getItem(VIOLATIONS_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return undefined;
    const visible = parsed as Record<string, unknown>;
    // Columns the old picker never saw keep their default: shown, addresses aside.
    return VIOLATION_COLUMNS.filter((key) =>
      typeof visible[key] === 'boolean' ? visible[key] : key !== 'fromAddr' && key !== 'toAddr'
    );
  } catch {
    return undefined;
  }
}
