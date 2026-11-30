import type { PrismaClient, WebhookSubscription } from '@prisma/client';
import { cursorOf, keysetPage } from '../keyset.js';
import { olderThan } from '../records/timelineCursor.js';
import { invalidateOrgSubscriptionCache } from './dispatch.js';
import { generateWebhookSecret } from './signing.js';

export interface CreateSubscriptionInput {
  organizationId: string;
  url: string;
  secret?: string;
  eventTypeFilters?: string[];
  headers?: Record<string, string>;
  isEnabled?: boolean;
}

export interface UpdateSubscriptionInput {
  url?: string;
  eventTypeFilters?: string[];
  headers?: Record<string, string>;
  isEnabled?: boolean;
  /** When true, mint a brand-new signing secret. */
  rotateSecret?: boolean;
}

/** Public (masked) view of a subscription — never exposes the raw secret. */
export interface SubscriptionView {
  id: string;
  url: string;
  isEnabled: boolean;
  eventTypeFilters: string[];
  headers: Record<string, string>;
  secretMasked: string;
  createdAt: string;
  updatedAt: string;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function toHeaders(value: unknown): Record<string, string> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, string>)
    : {};
}

/** Show only the last 4 chars of a secret; never leak the full value. */
export function maskSecret(secret: string): string {
  if (secret.length <= 4) return '••••';
  return `••••${secret.slice(-4)}`;
}

/**
 * Org-scoped CRUD for outbound webhook subscriptions. Every method takes an
 * `organizationId` and scopes its query by it, so a manager/admin of org A can
 * never read or mutate org B's subscriptions. Secrets are never returned via
 * the view mapper — only a masked form.
 */
export class WebhookSubscriptionService {
  constructor(private readonly prisma: PrismaClient) {}

  toView(sub: WebhookSubscription): SubscriptionView {
    return {
      id: sub.id,
      url: sub.url,
      isEnabled: sub.isEnabled,
      eventTypeFilters: toStringArray(sub.eventTypeFilters),
      headers: toHeaders(sub.headers),
      secretMasked: maskSecret(sub.secret),
      createdAt: sub.createdAt.toISOString(),
      updatedAt: sub.updatedAt.toISOString(),
    };
  }

  list(organizationId: string): Promise<WebhookSubscription[]> {
    return this.prisma.webhookSubscription.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrThrow(organizationId: string, id: string): Promise<WebhookSubscription | null> {
    const sub = await this.prisma.webhookSubscription.findFirst({
      where: { id, organizationId },
    });
    return sub;
  }

  async create(input: CreateSubscriptionInput): Promise<WebhookSubscription> {
    const sub = await this.prisma.webhookSubscription.create({
      data: {
        organizationId: input.organizationId,
        url: input.url,
        secret: input.secret && input.secret.length > 0 ? input.secret : generateWebhookSecret(),
        eventTypeFilters: input.eventTypeFilters ?? [],
        headers: input.headers ?? {},
        isEnabled: input.isEnabled ?? true,
      },
    });
    // The dispatch hot path caches "org has enabled subscriptions"; bust it so
    // events start (or stop) flowing immediately rather than after the TTL.
    invalidateOrgSubscriptionCache(input.organizationId);
    return sub;
  }

  /**
   * Update a subscription, scoped to its org. Returns null when not found in
   * the org (so the caller can 404 without leaking cross-tenant existence).
   */
  async update(
    organizationId: string,
    id: string,
    input: UpdateSubscriptionInput
  ): Promise<WebhookSubscription | null> {
    const existing = await this.getOrThrow(organizationId, id);
    if (!existing) return null;

    const data: Record<string, unknown> = {};
    if (input.url !== undefined) data.url = input.url;
    if (input.eventTypeFilters !== undefined) data.eventTypeFilters = input.eventTypeFilters;
    if (input.headers !== undefined) data.headers = input.headers;
    if (input.isEnabled !== undefined) data.isEnabled = input.isEnabled;
    if (input.rotateSecret) data.secret = generateWebhookSecret();

    const updated = await this.prisma.webhookSubscription.update({
      where: { id: existing.id },
      data,
    });
    // isEnabled may have toggled — bust the cached "org has subscriptions" flag.
    invalidateOrgSubscriptionCache(organizationId);
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await this.prisma.webhookSubscription.deleteMany({
      where: { id, organizationId },
    });
    if (result.count > 0) invalidateOrgSubscriptionCache(organizationId);
    return result.count > 0;
  }

  /** One keyset page of a subscription's delivery log, newest first on `(created_at, id)`. */
  async listDeliveries(
    organizationId: string,
    subscriptionId: string,
    { limit, cursor }: { limit: number; cursor?: string }
  ) {
    const rows = await this.prisma.webhookDelivery.findMany({
      where: { organizationId, subscriptionId, ...olderThan(cursorOf(cursor), '', 'createdAt') },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        eventId: true,
        activityId: true,
        status: true,
        statusCode: true,
        failureReason: true,
        attemptCount: true,
        nextRetryAt: true,
        lastAttemptAt: true,
        createdAt: true,
      },
    });
    return keysetPage(rows, limit, (row) => row.createdAt);
  }
}
