import {
  MAX_MESSAGE_FILTERS,
  type MessageFilterOperator,
  parseMessageFilters,
} from '@routly/shared';
import type { VehicleMessage } from '@/lib/api';
import { csvCell as cell } from '@/lib/csv';

/** One row of the filter builder, as typed: the value stays text until it is a number. */
export interface FilterRow {
  key: string;
  op: MessageFilterOperator;
  value: string;
}

export const EMPTY_ROW: FilterRow = { key: '', op: 'gt', value: '' };

/**
 * The builder's rows as the API's `where`, or why not. A row with no key or
 * no value is still being typed and is left out; one that is complete but
 * wrong is refused by the same parser the API runs, so the screen never
 * sends a filter the server would answer with a 400.
 */
export function toWhere(rows: FilterRow[]): { where: string } | { error: string } {
  const text = rows
    .filter((row) => row.key.trim() && row.value.trim())
    .slice(0, MAX_MESSAGE_FILTERS)
    .map((row) => `${row.key.trim()}:${row.op}:${row.value.trim()}`)
    .join(',');
  const parsed = parseMessageFilters(text);
  return parsed.ok ? { where: text } : { error: parsed.error };
}

/** The loaded rows as CSV, with the same columns the table shows. */
export function toCsv(rows: VehicleMessage[], params: string[], towed: boolean): string {
  const head = [
    'timestamp',
    'lat',
    'lon',
    'speed',
    'course',
    ...(towed ? [] : ['ignition']),
    'satellites',
    ...params,
  ];
  const body = rows.map((row) =>
    [
      row.timestamp,
      row.lat,
      row.lon,
      row.speed,
      row.course,
      ...(towed ? [] : [row.ignition]),
      row.satellites,
      ...params.map((param) => row.params[param]),
    ]
      .map(cell)
      .join(',')
  );
  return [head.map(cell).join(','), ...body].join('\n');
}
