import { AppError, ErrorCodes, type ValidationError } from '../plugins/errorHandler.js';

export function unauthorized(message = 'Unauthorized'): never {
  throw new AppError(401, ErrorCodes.UNAUTHORIZED, message);
}

export function forbidden(message = 'Forbidden'): never {
  throw new AppError(403, ErrorCodes.FORBIDDEN, message);
}

export function notFound(message: string): never {
  throw new AppError(404, ErrorCodes.NOT_FOUND, message);
}

export function conflict(message: string): never {
  throw new AppError(409, ErrorCodes.CONFLICT, message);
}

export function badRequest(message: string): never {
  throw new AppError(400, ErrorCodes.INVALID_INPUT, message);
}

export function serviceUnavailable(message = 'Service unavailable'): never {
  throw new AppError(503, ErrorCodes.SERVICE_UNAVAILABLE, message);
}

export function validationError(message: string, details: ValidationError[]): never {
  throw new AppError(400, ErrorCodes.VALIDATION_ERROR, message, details);
}
