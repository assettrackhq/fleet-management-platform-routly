import { Prisma } from '@prisma/client';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { ZodError } from 'zod';
import { AppError, ErrorCodes, type ValidationError } from '../lib/appError.js';
import { logError } from '../lib/logger/error.js';
import { bearerChallenge } from '../lib/oauth/challenge.js';
import {
  type ApiError,
  buildApiError,
  type FastifyValidationError,
  handleFastifyValidation,
  handlePrismaError,
  isProblemBody,
  zodToValidationErrors,
} from './errorProblems.js';

export { AppError, ErrorCodes, type ValidationError };

async function errorHandlerPlugin(fastify: FastifyInstance) {
  fastify.setErrorHandler(
    (error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) => {
      if (process.env.DEBUG_ERRORS) console.error('DBGERR', request.url, error);
      let apiError: ApiError;

      if (isProblemBody(error)) {
        // Already a problem document; keep its status, and its traceId over the
        // builder's, since the limiter wrote one for this very request.
        apiError = { ...error, instance: error.instance ?? request.url };
      } else if (error instanceof ZodError) {
        apiError = buildApiError(
          request,
          400,
          'Validation Error',
          ErrorCodes.VALIDATION_ERROR,
          'Request validation failed',
          zodToValidationErrors(error)
        );
      } else if (
        'validation' in error &&
        Array.isArray((error as FastifyValidationError).validation)
      ) {
        apiError = handleFastifyValidation(error as FastifyValidationError, request);
      } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
        apiError = handlePrismaError(error, request);
      } else if (error instanceof AppError) {
        const title = error.statusCode < 500 ? 'Client Error' : 'Server Error';
        apiError = buildApiError(
          request,
          error.statusCode,
          title,
          error.errorCode,
          error.message,
          error.details
        );
      } else {
        const status = (error as FastifyError).statusCode || 500;
        const isClient = status >= 400 && status < 500;
        apiError = buildApiError(
          request,
          status,
          isClient ? 'Client Error' : 'Internal Server Error',
          isClient ? ErrorCodes.INVALID_INPUT : ErrorCodes.INTERNAL_ERROR,
          isClient ? error.message : 'An unexpected error occurred'
        );
      }

      const logData = {
        traceId: request.id,
        status: apiError.status,
        errorCode: apiError.errorCode,
        url: request.url,
        userId: request.userId ?? request.user?.sub,
        organizationId: request.organizationId,
      };

      if (apiError.status >= 500) {
        let category: 'validation' | 'database' | 'external' | 'auth' | 'internal' = 'internal';
        if (error instanceof Prisma.PrismaClientKnownRequestError) category = 'database';

        logError(
          fastify,
          error as Error,
          {
            requestId: request.id,
            userId: request.userId ?? request.user?.sub,
            organizationId: request.organizationId,
            operation: `${request.method} ${request.url}`,
          },
          { severity: 'high', category }
        );
      } else {
        fastify.log.warn(logData, apiError.detail);
      }

      // Where an OAuth client goes to get a token (RFC 9728 §5.1).
      const challenge = apiError.status === 401 ? bearerChallenge(request) : null;
      if (challenge) reply.header('WWW-Authenticate', challenge);

      return reply.status(apiError.status).send(apiError);
    }
  );

  fastify.log.info('Error handler plugin initialized');
}

export default fp(errorHandlerPlugin, { name: 'errorHandler', fastify: '5.x' });
