import { HttpResponse } from 'msw';

/** Request helpers every group of handlers uses: pagination, search, date range. */

export const json = HttpResponse.json;
export const pg = (request: Request) => {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get('page') ?? 1),
    limit: Number(url.searchParams.get('limit') ?? 20),
  };
};
/** `cursor` and `limit` of a keyset-paginated list. */
export const keyset = (request: Request) => {
  const url = new URL(request.url);
  return {
    cursor: url.searchParams.get('cursor'),
    limit: Number(url.searchParams.get('limit') ?? 20),
  };
};
export const search = (request: Request) =>
  (new URL(request.url).searchParams.get('search') ?? '').toLowerCase();
/**
 * A window edge as an ISO instant, so it compares as a string against the
 * fixtures' timestamps. A bare `YYYY-MM-DD` means the whole day: compared
 * as-is, `to=2026-10-06` sorts before every timestamp of the 6th and the
 * window's last day fell out of it.
 */
export function bound(value: string | null, edge: 'from' | 'to'): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value ?? '';
  return `${value}T${edge === 'from' ? '00:00:00.000' : '23:59:59.999'}Z`;
}

export const range = (request: Request) => {
  const url = new URL(request.url);
  return {
    from: bound(url.searchParams.get('from'), 'from'),
    to: bound(url.searchParams.get('to'), 'to'),
  };
};
export const qp = (request: Request, k: string) => new URL(request.url).searchParams.get(k);

/** An RFC 7807 error body, the shape the API answers a rejected request with. */
const PROBLEMS = {
  400: { title: 'Bad Request', errorCode: 'VALIDATION_ERROR' },
  403: { title: 'Forbidden', errorCode: 'FORBIDDEN' },
  404: { title: 'Not Found', errorCode: 'NOT_FOUND' },
  409: { title: 'Conflict', errorCode: 'CONFLICT' },
  410: { title: 'Gone', errorCode: 'REPORT_RESULT_EXPIRED' },
} as const;

export const problem = (status: keyof typeof PROBLEMS, detail: string) =>
  json({ type: 'about:blank', ...PROBLEMS[status], status, detail }, { status });

/** A boolean query parameter, read as the API's `z.stringbool()` reads it. */
export const qpBool = (request: Request, k: string) =>
  ['true', '1', 'yes', 'on', 'y', 'enabled'].includes(qp(request, k)?.toLowerCase() ?? '');

/**
 * A repeatable parameter, in every shape a client sends one: `k=a&k=b`,
 * `k[]=a` or `k=a,b`. The API accepts all three, so a handler that reads only
 * `qp` answers the unfiltered question and looks like it filtered.
 */
export const qpList = (request: Request, k: string): string[] => {
  const params = new URL(request.url).searchParams;
  return [...params.getAll(k), ...params.getAll(`${k}[]`)]
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);
};
