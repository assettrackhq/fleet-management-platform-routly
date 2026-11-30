import type { FastifyBaseLogger } from 'fastify';
import type { LogContext, Logger } from './types.js';

function mergeContext(
  baseContext?: LogContext,
  extraContext?: LogContext
): Record<string, unknown> {
  return {
    ...(baseContext ?? {}),
    ...(extraContext ?? {}),
  };
}

export function createLogger(base: FastifyBaseLogger, defaultContext?: LogContext): Logger {
  return {
    debug(msg: string, context?: LogContext) {
      base.debug(mergeContext(defaultContext, context), msg);
    },
    info(msg: string, context?: LogContext) {
      base.info(mergeContext(defaultContext, context), msg);
    },
    warn(msg: string, context?: LogContext) {
      base.warn(mergeContext(defaultContext, context), msg);
    },
    error(msg: string, error?: Error, context?: LogContext) {
      const payload = mergeContext(defaultContext, context);
      if (error) {
        base.error({ ...payload, err: error }, msg);
        return;
      }
      base.error(payload, msg);
    },
    child(context: LogContext) {
      return createLogger(base, mergeContext(defaultContext, context));
    },
  };
}
