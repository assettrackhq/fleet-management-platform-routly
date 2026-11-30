/**
 * What the API says when it refuses.
 *
 * Every error the server returns is an RFC 7807 problem document — `title`,
 * `detail`, `status`, and a `traceId` that matches the one in its logs. This
 * turns that into a thrown JavaScript error, because the shape is useful and
 * `catch` is where most callers want it.
 */

/** The body the backend returns on any failure. */
export interface ProblemDocument {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Matches the `traceId` in the server's log line for this request. */
  traceId?: string;
  /** A stable string such as `UNAUTHORIZED` — safer to branch on than a message. */
  errorCode?: string;
}

export class RoutlyApiError extends Error {
  readonly status: number;
  readonly errorCode?: string;
  readonly traceId?: string;
  readonly problem: ProblemDocument;

  constructor(problem: ProblemDocument, status: number) {
    // `detail` is the sentence written for a person; `title` is the category.
    // Falling through both rather than printing "[object Object]", which is
    // what a caller sees when an SDK throws the parsed body itself.
    super(problem.detail || problem.title || `Request failed with status ${status}`);
    this.name = 'RoutlyApiError';
    this.status = problem.status ?? status;
    this.errorCode = problem.errorCode;
    this.traceId = problem.traceId;
    this.problem = problem;
  }
}

function asProblem(error: unknown): ProblemDocument {
  return error && typeof error === 'object' ? (error as ProblemDocument) : {};
}

/**
 * Take the data out of a result, or throw.
 *
 * openapi-fetch returns `{ data, error }` rather than throwing, which is the
 * right default — it makes the failure a value the type system can see. Wrap a
 * call in this when you would rather have an exception:
 *
 * ```ts
 * const fleet = unwrap(await routly.GET('/v1/vehicles'));
 * ```
 */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || result.data === undefined) {
    throw new RoutlyApiError(asProblem(result.error), result.response.status);
  }
  return result.data;
}
