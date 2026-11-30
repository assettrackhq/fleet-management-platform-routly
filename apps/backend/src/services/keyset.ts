import { badRequest } from '../utils/httpErrors.js';
import { decodeCursor, encodeCursor } from './records/timelineCursor.js';

/**
 * Keyset pagination for lists that grow without bound.
 *
 * A page is read with `limit + 1` rows, newest first on `(at, id)`; the extra
 * row only says there is more. The cursor is the last row returned, and the
 * next read starts after it (`olderThan` from the timeline cursor), so page 50
 * costs what page 1 does and no `count(*)` is run.
 */
export interface KeysetPage<T> {
  data: T[];
  nextCursor: string | null;
}

/** The position a `cursor` query parameter names; a malformed one is a 400. */
export function cursorOf(cursor: string | undefined) {
  const position = decodeCursor(cursor);
  if (cursor && !position) badRequest('Invalid cursor');
  return position;
}

/** Cuts the `limit + 1` rows read to a page, with the cursor of its last row. */
export function keysetPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  atOf: (row: T) => Date
): KeysetPage<T> {
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  return {
    data,
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ id: last.id, at: atOf(last).toISOString() })
        : null,
  };
}

/** A column a list may be ordered by; `column` must be non-null and indexed as `(organization_id, column, id)`. */
export interface KeysetSort {
  key: string;
  column: string;
  dir: 'asc' | 'desc';
  kind: 'date' | 'number' | 'string';
}

type SortValue = string | number;

const toWire = (value: Date | SortValue): SortValue =>
  value instanceof Date ? value.toISOString() : value;

const fromWire = (sort: KeysetSort, value: SortValue) =>
  sort.kind === 'date' ? new Date(value) : value;

/** The cursor of a row in a list ordered by `sort`: the sort key, the row's value, and its id. */
export function encodeSortCursor(sort: KeysetSort, value: Date | SortValue, id: string): string {
  return Buffer.from(JSON.stringify({ k: sort.key, v: toWire(value), id }), 'utf8').toString(
    'base64url'
  );
}

/** The position `cursor` names under `sort`; malformed, or made under another sort, is a 400. */
export function decodeSortCursor(cursor: string | undefined, sort: KeysetSort) {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      k?: unknown;
      v?: unknown;
      id?: unknown;
    };
    const typed =
      sort.kind === 'number'
        ? typeof parsed.v === 'number' && Number.isFinite(parsed.v)
        : typeof parsed.v === 'string' &&
          (sort.kind === 'string' || !Number.isNaN(Date.parse(parsed.v)));
    if (parsed.k === sort.key && typed && typeof parsed.id === 'string') {
      return { value: fromWire(sort, parsed.v as SortValue), id: parsed.id };
    }
  } catch {
    // falls through to the 400
  }
  return badRequest('Invalid cursor');
}

/**
 * Prisma `where` for rows after `cursor` in `sort`'s order, ties on id in the
 * same direction. It has its own `OR`, so put it in the caller's `AND` array.
 * The redundant bound on the column lets the index scan start at the cursor.
 */
export function keysetSortWhere(cursor: string | undefined, sort: KeysetSort) {
  const position = decodeSortCursor(cursor, sort);
  if (!position) return {};
  const [past, bound] = sort.dir === 'desc' ? (['lt', 'lte'] as const) : (['gt', 'gte'] as const);
  const { value, id } = position;
  return {
    [sort.column]: { [bound]: value },
    OR: [{ [sort.column]: { [past]: value } }, { [sort.column]: value, id: { [past]: id } }],
  };
}

export function keysetSortOrderBy(sort: KeysetSort) {
  return [{ [sort.column]: sort.dir }, { id: sort.dir }];
}

/** Cuts the `limit + 1` rows read to a page; the cursor is made from the last row's sort value. */
export function keysetSortPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  sort: KeysetSort,
  valueOf: (row: T) => Date | SortValue
): KeysetPage<T> {
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  return {
    data,
    nextCursor: rows.length > limit && last ? encodeSortCursor(sort, valueOf(last), last.id) : null,
  };
}
