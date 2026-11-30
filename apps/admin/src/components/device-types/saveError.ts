import { RoutlyApiError } from '@routly/sdk';

/** The server's refusals, one per line, under the toast. */
export function describeSaveError(error: unknown): string {
  if (!(error instanceof RoutlyApiError)) return error instanceof Error ? error.message : '';
  const problem = error.problem as { errors?: { field: string; message: string }[] };
  return problem.errors?.length
    ? problem.errors.map((entry) => `${entry.field}: ${entry.message}`).join('\n')
    : error.message;
}
