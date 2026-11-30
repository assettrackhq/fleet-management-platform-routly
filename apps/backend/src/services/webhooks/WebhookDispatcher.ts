import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { computeNextRetryAt } from './matching.js';
import { buildSignatureHeader } from './signing.js';
import {
  DEFAULT_DISPATCHER_CONFIG,
  type DeliverableSubscription,
  type FetchLike,
  type WebhookDispatcherConfig,
  type WebhookEventPayload,
} from './types.js';
import { assertPublicWebhookUrl } from './urlGuard.js';

const MAX_RESPONSE_BODY_CHARS = 2_000;

export interface DispatcherDeps {
  prisma: PrismaClient;
  log: FastifyBaseLogger;
  /** Injected for tests; defaults to global fetch. */
  fetchImpl?: FetchLike;
  /**
   * SSRF guard run immediately before each request (DNS-rebind protection).
   * Defaults to the real {@link assertPublicWebhookUrl}; tests inject a stub.
   */
  urlGuard?: (url: string) => Promise<void>;
  config?: Partial<WebhookDispatcherConfig>;
}

/**
 * Builds the outbound request (headers + signed body) for a delivery and POSTs
 * it, then records the outcome on the WebhookDelivery row. Pure transport +
 * persistence — selecting which deliveries to send lives in the dispatch hook
 * (saveEvents) and the retry sweeper.
 */
export class WebhookDispatcher {
  private readonly prisma: PrismaClient;
  private readonly log: FastifyBaseLogger;
  private readonly fetchImpl: FetchLike;
  private readonly urlGuard: (url: string) => Promise<void>;
  private readonly config: WebhookDispatcherConfig;

  constructor(deps: DispatcherDeps) {
    this.prisma = deps.prisma;
    this.log = deps.log;
    this.fetchImpl = deps.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    this.urlGuard = deps.urlGuard ?? assertPublicWebhookUrl;
    this.config = { ...DEFAULT_DISPATCHER_CONFIG, ...deps.config };
  }

  /** Assemble the signed headers for a delivery. */
  buildHeaders(
    subscription: DeliverableSubscription,
    payload: WebhookEventPayload,
    rawBody: string,
    deliveryId: string
  ): Record<string, string> {
    return {
      ...subscription.headers,
      'Content-Type': 'application/json',
      'X-Routly-Event': payload.type,
      'X-Routly-Delivery': deliveryId,
      'X-Routly-Signature': buildSignatureHeader(rawBody, subscription.secret),
    };
  }

  /**
   * Attempt to deliver `payload` to `subscription` for an existing
   * WebhookDelivery row. Records DELIVERED on 2xx, otherwise FAILED (scheduling
   * a retry) or DEADLETTER once maxAttempts is exhausted. Never throws.
   */
  async attemptDelivery(
    deliveryId: string,
    subscription: DeliverableSubscription,
    payload: WebhookEventPayload,
    priorAttemptCount: number
  ): Promise<void> {
    const rawBody = JSON.stringify(payload);
    const headers = this.buildHeaders(subscription, payload, rawBody, deliveryId);
    const attemptCount = priorAttemptCount + 1;
    const now = new Date();

    // SSRF re-validation (DNS-rebind protection): re-resolve + re-assert the
    // target is public immediately before the request, even though it was
    // validated at create/update time (a host can be re-pointed to a private
    // IP afterwards). A residual TOCTOU window remains between this check and
    // the socket connect — see urlGuard.ts. A blocked target marks the
    // delivery FAILED (schedules a retry) rather than crashing the worker.
    try {
      await this.urlGuard(subscription.url);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      await this.markFailedOrDeadletter(deliveryId, attemptCount, now, reason, null, null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.requestTimeoutMs);

    try {
      const response = await this.fetchImpl(subscription.url, {
        method: 'POST',
        headers,
        body: rawBody,
        signal: controller.signal,
      });

      const responseBody = (await safeReadBody(response)).slice(0, MAX_RESPONSE_BODY_CHARS);
      const ok = response.status >= 200 && response.status < 300;

      if (ok) {
        await this.markDelivered(deliveryId, response.status, responseBody, attemptCount, now);
      } else {
        await this.markFailedOrDeadletter(
          deliveryId,
          attemptCount,
          now,
          `HTTP ${response.status}`,
          response.status,
          responseBody
        );
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      await this.markFailedOrDeadletter(deliveryId, attemptCount, now, reason, null, null);
    } finally {
      clearTimeout(timer);
    }
  }

  private async markDelivered(
    deliveryId: string,
    statusCode: number,
    responseBody: string,
    attemptCount: number,
    now: Date
  ): Promise<void> {
    await this.prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: 'DELIVERED',
        statusCode,
        responseBody,
        attemptCount,
        lastAttemptAt: now,
        nextRetryAt: null,
        failureReason: null,
      },
    });
  }

  private async markFailedOrDeadletter(
    deliveryId: string,
    attemptCount: number,
    now: Date,
    failureReason: string,
    statusCode: number | null,
    responseBody: string | null
  ): Promise<void> {
    const exhausted = attemptCount >= this.config.maxAttempts;
    const nextRetryAt = exhausted
      ? null
      : computeNextRetryAt(attemptCount, this.config.backoffCapMinutes, now);

    await this.prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: exhausted ? 'DEADLETTER' : 'FAILED',
        statusCode,
        responseBody,
        failureReason,
        attemptCount,
        lastAttemptAt: now,
        nextRetryAt,
      },
    });

    this.log.warn(
      { deliveryId, attemptCount, statusCode, failureReason, deadletter: exhausted },
      'Webhook delivery attempt failed'
    );
  }
}

async function safeReadBody(response: { text: () => Promise<string> }): Promise<string> {
  try {
    return (await response.text()) ?? '';
  } catch {
    return '';
  }
}
