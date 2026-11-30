/**
 * The message log's filter: `speed:gt:80,can.engine.rpm:gte:1500`.
 *
 * The same `<name>:<op>:<number>` shape the activity feed's `metric` filter
 * takes, so a person who has written one can write the other. Parsed here
 * rather than in the route because the demo answers the same query and has to
 * refuse the same mistakes; a filter the demo accepts and the API rejects is a
 * screen that works until someone points it at a real server.
 */

export const MESSAGE_FILTER_OPERATORS = ['gt', 'gte', 'lt', 'lte', 'eq'] as const;
export type MessageFilterOperator = (typeof MESSAGE_FILTER_OPERATORS)[number];

export interface MessageFilter {
  /** A telemetry channel (`speed`, `externalVoltage`) or a raw parameter (`can.engine.rpm`). */
  key: string;
  op: MessageFilterOperator;
  value: number;
}

/** More conditions than this is a query, not a filter; each is an unindexed scan predicate. */
export const MAX_MESSAGE_FILTERS = 5;

/** A key as `openSensors` stores one; no colon, so the separator is unambiguous. */
const KEY = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/;

function isOperator(value: string | undefined): value is MessageFilterOperator {
  return MESSAGE_FILTER_OPERATORS.includes(value as MessageFilterOperator);
}

export type ParsedMessageFilters =
  | { ok: true; filters: MessageFilter[] }
  | { ok: false; error: string };

export function parseMessageFilters(text: string): ParsedMessageFilters {
  const parts = text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > MAX_MESSAGE_FILTERS) {
    return { ok: false, error: `At most ${MAX_MESSAGE_FILTERS} conditions` };
  }

  const filters: MessageFilter[] = [];
  for (const part of parts) {
    const [key, op, amount, ...rest] = part.split(':');
    // `Number('')` is 0, so an empty value has to be refused before it parses.
    const value = amount?.trim() ? Number(amount) : Number.NaN;
    if (rest.length > 0 || !key || !KEY.test(key) || !isOperator(op) || !Number.isFinite(value)) {
      return {
        ok: false,
        error: `Expected <key>:<${MESSAGE_FILTER_OPERATORS.join('|')}>:<number>, got "${part}"`,
      };
    }
    filters.push({ key, op, value });
  }
  return { ok: true, filters };
}

/** The comparison itself, for a caller that filters in memory rather than in SQL. */
export function matchesMessageFilter(reading: number, { op, value }: MessageFilter): boolean {
  switch (op) {
    case 'gt':
      return reading > value;
    case 'gte':
      return reading >= value;
    case 'lt':
      return reading < value;
    case 'lte':
      return reading <= value;
    case 'eq':
      return reading === value;
  }
}
