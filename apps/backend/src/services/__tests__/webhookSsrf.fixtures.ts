export const noopLog = {
  warn: () => {},
  error: () => {},
  info: () => {},
  debug: () => {},
} as unknown as import('fastify').FastifyBaseLogger;
