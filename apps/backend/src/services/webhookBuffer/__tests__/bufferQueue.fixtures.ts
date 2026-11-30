import type { WebhookStreamEnvelope } from '../../../plugins/webhookBuffer/types.js';

export const STREAM = 'webhook:messages';
export const GROUP = 'webhook-workers';

export function envelope(overrides: Partial<WebhookStreamEnvelope> = {}): WebhookStreamEnvelope {
  return {
    messageId: 'm-1',
    provider: 'flespi',
    receivedAt: 1000,
    messages: [{ ident: 'abc', timestamp: 5 }],
    ...overrides,
  };
}
