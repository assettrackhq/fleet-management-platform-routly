import type { RecordColumn } from './types';

const PRIMARY_FIELDS = 3;
const STATUS_KEY = /^(status|state|severity)$/;

export interface CardRoles<T> {
  select?: RecordColumn<T>;
  title?: RecordColumn<T>;
  status?: RecordColumn<T>;
  primary: RecordColumn<T>[];
  meta: RecordColumn<T>[];
}

/**
 * Which visible column plays which part on a phone's card: the column's own
 * `mobile` hint where it has one, a reading of its position and key where not.
 */
export function cardRoles<T>(columns: RecordColumn<T>[]): CardRoles<T> {
  const roles: CardRoles<T> = { primary: [], meta: [] };
  const rest = columns.filter((column) => {
    if (column.key === 'select') {
      roles.select = column;
      return false;
    }
    return column.mobile !== 'hidden';
  });
  roles.title = rest.find((column) => column.mobile === 'title') ?? rest[0];
  roles.status =
    rest.find((column) => column.mobile === 'status') ??
    rest.find((column) => column !== roles.title && !column.mobile && STATUS_KEY.test(column.key));

  let room = PRIMARY_FIELDS;
  for (const column of rest) {
    if (column === roles.title || column === roles.status) continue;
    if (column.mobile === 'meta') roles.meta.push(column);
    else if (column.mobile === 'primary') roles.primary.push(column);
    else if (!column.mobile && room > 0) {
      roles.primary.push(column);
      room -= 1;
    }
  }
  return roles;
}
