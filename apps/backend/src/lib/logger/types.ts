export interface LogContext {
  requestId?: string;
  userId?: string;
  organizationId?: string;
  vehicleId?: string;
  traceId?: string;
  spanId?: string;
  [key: string]: unknown;
}

export interface Logger {
  debug(msg: string, context?: LogContext): void;
  info(msg: string, context?: LogContext): void;
  warn(msg: string, context?: LogContext): void;
  error(msg: string, error?: Error, context?: LogContext): void;
  child(context: LogContext): Logger;
}
