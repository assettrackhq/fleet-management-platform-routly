import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { createLogger } from './factory.js';
import { redactObject } from './redact.js';

export interface ErrorLog {
  error: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
    cause?: ErrorLog['error'];
  };
  context: {
    requestId?: string;
    userId?: string;
    organizationId?: string;
    operation: string;
    input?: Record<string, unknown>;
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'validation' | 'database' | 'external' | 'auth' | 'internal';
  recoverable: boolean;
}

function serializeError(error: Error): ErrorLog['error'] {
  const base: ErrorLog['error'] = {
    name: error.name,
    message: error.message,
    stack: error.stack,
    code: (error as { code?: string }).code,
  };

  const cause = (error as { cause?: unknown }).cause;
  if (cause instanceof Error) {
    base.cause = serializeError(cause);
  }

  return base;
}

function generateErrorFingerprint(error: Error): string {
  const stack = error.stack || '';
  const firstFrame = stack.split('\n')[1] || '';
  return crypto
    .createHash('md5')
    .update(`${error.name}:${error.message}:${firstFrame}`)
    .digest('hex')
    .slice(0, 8);
}

export function logError(
  fastify: FastifyInstance,
  error: Error,
  context: ErrorLog['context'],
  options?: {
    severity?: ErrorLog['severity'];
    category?: ErrorLog['category'];
  }
): void {
  const severity = options?.severity ?? 'medium';
  const category = options?.category ?? 'internal';
  const recoverable = severity !== 'critical';
  const fingerprint = generateErrorFingerprint(error);

  const payload: ErrorLog = {
    error: serializeError(error),
    context: redactObject(context),
    severity,
    category,
    recoverable,
  };

  const logger = createLogger(fastify.log);
  logger.error('Error captured', error, {
    errorFingerprint: fingerprint,
    error: payload.error,
    context: payload.context,
    severity: payload.severity,
    category: payload.category,
    recoverable: payload.recoverable,
  });
}
