import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  FlespiProvider,
  GenericHttpProvider,
  getProvider,
  registerProvider,
  TraccarProvider,
} from 'fleet-telematics-ingest';
import { runWebhookPipeline } from '../../services/ingest/processing.js';
import { flespiEnv, genericEnv, traccarEnv } from '../../services/telemetry-providers/hostEnv.js';
import { webhookPostCheck, webhookPostResponse, webhookTestResponses } from './schemas.js';

// Register default providers on module load. Registering is inert: each
// provider only becomes reachable once its webhook secret is configured, and
// an unconfigured one rejects rather than accepts.
registerProvider(new FlespiProvider(flespiEnv));
registerProvider(new GenericHttpProvider(genericEnv));
registerProvider(new TraccarProvider(traccarEnv));

export default async function webhookRoutes(fastify: FastifyInstance) {
  fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    (req as FastifyRequest & { rawBody?: string }).rawBody = body as string;
    try {
      done(null, JSON.parse(body as string));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  fastify.post(
    '/webhook/:provider',
    {
      schema: {
        operationId: 'receiveWebhook',
        summary: 'Receive provider telemetry push',
        description:
          'Inbound endpoint for tracker/telematics providers (e.g. Flespi, Traccar, a generic HTTP sender) pushing telemetry batches to Routly. Not for agents or end users: it takes no user session or API key and authenticates the provider instead (Flespi: HMAC-SHA256 x-flespi-signature or x-webhook-secret; Traccar/generic: x-webhook-secret header). Returns 202 when the ingestion buffer is enabled, otherwise 200 with processing counts. Do not call this to read data.',
        tags: ['webhook'],
        params: {
          type: 'object',
          properties: {
            provider: {
              type: 'string',
              description:
                'Provider ID registered in Routly: "flespi", "traccar" or "generic". Unknown IDs return 404.',
            },
          },
          required: ['provider'],
        },
        body: { description: 'Provider-specific JSON payload (raw message batch).' },
        response: webhookPostResponse,
      },
      config: { responseSchemas: webhookPostCheck.check },
    },
    async (request: FastifyRequest<{ Params: { provider: string } }>, reply: FastifyReply) => {
      const providerId = request.params.provider;

      const provider = getProvider(providerId);
      if (!provider) {
        return reply.code(404).send({ success: false, error: `Unknown provider: ${providerId}` });
      }

      try {
        const authResult = provider.verifyAuth(request);
        if (authResult) return reply.code(authResult.code).send(authResult.body);

        const messages = provider.parsePayload(request.body);
        if (!messages)
          return reply.code(400).send({ success: false, error: 'Invalid payload format' });
        if (messages.length === 0)
          return reply.send({ success: true, processed: 0, events: 0, errors: 0 });

        // Fast path: when the ingestion buffer is ENABLED (WEBHOOK_BUFFER_ENABLED=true)
        // the route only does auth + parse, then hands the raw batch to the buffer
        // and returns 202. The in-process worker runs the SAME pipeline async.
        // When the flag is OFF, `fastify.webhookBuffer` is undefined and we fall
        // through to the unchanged synchronous pipeline below.
        if (fastify.webhookBuffer) {
          const result = await fastify.webhookBuffer.enqueue(providerId, messages);
          if ('rejected' in result) {
            return reply.code(503).send({ success: false, error: 'Webhook buffer at capacity' });
          }
          fastify.log.debug(
            { queued: result.queued, provider: providerId, messageId: result.messageId },
            'Webhook batch queued to ingestion buffer'
          );
          return reply.code(202).send({
            success: true,
            queued: result.queued,
            messageId: result.messageId,
          });
        }

        fastify.log.debug(
          { count: messages.length, provider: providerId },
          'Processing webhook messages'
        );

        const result = await runWebhookPipeline(fastify, provider, messages);

        if (result.storageErrors > 0) {
          return reply.code(500).send({
            success: false,
            processed: result.processed,
            stored: result.stored,
            events: result.events,
            errors: result.errors,
            error: 'Telemetry storage failed',
          });
        }

        return reply.send({
          success: true,
          processed: result.processed,
          stored: result.stored,
          events: result.events,
          errors: result.errors,
        });
      } catch (error) {
        if (fastify.metrics) fastify.metrics.incWebhookErrors('exception');
        fastify.log.error({ err: error }, 'Webhook processing error');
        return reply.code(500).send({ success: false, error: 'Internal server error' });
      }
    }
  );

  fastify.get(
    '/webhook/test',
    {
      schema: {
        operationId: 'checkWebhookEndpoint',
        summary: 'Check webhook endpoint is ready',
        description:
          'Unauthenticated liveness check for the telemetry webhook endpoint, used when wiring up a provider. Returns a static ok status and timestamp; reads and changes no data. Not needed by agents.',
        tags: ['webhook'],
        response: webhookTestResponses.response,
      },
      config: { responseSchemas: webhookTestResponses.check },
    },
    async () => ({
      status: 'ok',
      timestamp: new Date().toISOString(),
      message: 'Webhook endpoint is ready',
    })
  );
}
