import type { Prisma } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import type { ZodError } from 'zod';
import { ErrorCodes, type ValidationError } from '../lib/appError.js';

/** RFC 7807 Problem Details response */
export interface ApiError {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errorCode?: string;
  errors?: ValidationError[];
}

/**
 * A thrown value that is already an RFC 7807 body.
 *
 * `@fastify/rate-limit` builds its own problem document through
 * `errorResponseBuilder` and throws the plain object, which carries `status`
 * and no `statusCode`. The fallback branch below reads `statusCode`, so every
 * rate-limit rejection left here as a 500 "An unexpected error occurred" — a
 * client could not tell it had been throttled, and the 60-second hint the
 * limiter had taken the trouble to compute never arrived.
 */
export function isProblemBody(error: unknown): error is ApiError & { retryAfter?: number } {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as ApiError).status === 'number' &&
    typeof (error as ApiError).title === 'string' &&
    typeof (error as ApiError).type === 'string'
  );
}

/** Convert Zod errors to ValidationError format */
export function zodToValidationErrors(error: ZodError): ValidationError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));
}

/** Prisma error code mappings */
const PRISMA_ERRORS: Record<
  string,
  { status: number; title: string; errorCode: string; detail: string }
> = {
  P2002: {
    status: 409,
    title: 'Conflict',
    errorCode: ErrorCodes.ALREADY_EXISTS,
    detail: 'Resource already exists',
  },
  P2025: {
    status: 404,
    title: 'Not Found',
    errorCode: ErrorCodes.NOT_FOUND,
    detail: 'Resource not found',
  },
  P2003: {
    status: 400,
    title: 'Bad Request',
    errorCode: ErrorCodes.INVALID_INPUT,
    detail: 'Invalid reference',
  },
};

/** Build RFC 7807 ApiError response */
export function buildApiError(
  request: FastifyRequest,
  status: number,
  title: string,
  errorCode: string,
  detail: string,
  errors?: ValidationError[]
): ApiError {
  return {
    type: `https://httpstatuses.com/${status}`,
    title,
    status,
    detail,
    instance: request.url,
    traceId: request.id,
    errorCode,
    ...(errors?.length && { errors }),
  };
}

/** Handle Prisma errors with detailed messages */
export function handlePrismaError(
  error: Prisma.PrismaClientKnownRequestError,
  request: FastifyRequest
): ApiError {
  // An id that is not a UUID names nothing, so it is "not found" as an unknown
  // one is; the column type refuses it before any row is looked at.
  const notAUuid = error.code === 'P2007' && /type uuid/.test(error.message);
  const base = PRISMA_ERRORS[notAUuid ? 'P2025' : error.code] || {
    status: 500,
    title: 'Internal Server Error',
    errorCode: ErrorCodes.INTERNAL_ERROR,
    detail: 'Database error',
  };
  let detail = base.detail;
  if (error.code === 'P2002')
    detail = `${detail}: ${(error.meta?.target as string[])?.join(', ') || 'unique constraint'}`;
  else if (notAUuid) detail = base.detail;
  else if (error.code === 'P2025') detail = (error.meta?.cause as string) || detail;
  else if (error.code === 'P2003') detail = `${detail}: ${error.meta?.field_name || 'foreign key'}`;
  return buildApiError(request, base.status, base.title, base.errorCode, detail);
}

/** Fastify validation error shape */
export interface FastifyValidationError {
  validation: Array<{
    instancePath?: string;
    params?: { missingProperty?: string };
    message?: string;
    keyword?: string;
  }>;
}

/** Handle Fastify JSON schema validation errors */
export function handleFastifyValidation(
  error: FastifyValidationError,
  request: FastifyRequest
): ApiError {
  const validationErrors: ValidationError[] = error.validation.map((v) => ({
    field:
      v.instancePath?.replace(/^\//, '').replace(/\//g, '.') ||
      v.params?.missingProperty ||
      'unknown',
    message: v.message || 'Invalid value',
    code: v.keyword || 'invalid',
  }));
  return buildApiError(
    request,
    400,
    'Validation Error',
    ErrorCodes.VALIDATION_ERROR,
    'Request validation failed',
    validationErrors
  );
}
