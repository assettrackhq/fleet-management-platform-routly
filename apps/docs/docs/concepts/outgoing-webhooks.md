---
title: "Outgoing webhooks"
description: "Subscribing an HTTP endpoint to Routly events: signing, retries, dead letters and the SSRF guard."
sidebar_position: 20
---

# Outgoing webhooks

A webhook subscription points Routly events at an HTTP endpoint. The dispatcher POSTs a JSON payload per matched event; the sweeper retries failures and parks exhausted ones as dead letters.

## What is sent

Each delivery POSTs the event payload with an `X-Routly-Signature` header: `sha256=` plus the hex HMAC-SHA256 of the raw body, keyed by the subscription secret. A receiver verifies by recomputing the HMAC over the raw body and comparing with a timing-safe equal. The secret is generated at subscription creation and never shown again.

## Subscriptions

A `WebhookSubscription` holds the URL, the subscribed events, the secret, and an active flag. Matching (`matching.ts`) decides which events a subscription receives. Subscription management requires `MANAGER` and above.

## Delivery and retries

`WebhookDeliveryStatus` is `PENDING`, `DELIVERED`, `FAILED`, or `DEADLETTER`. Tuning variables:

| Variable | Default | Meaning |
|---|---|---|
| `WEBHOOK_TIMEOUT_MS` | 10000 | per-attempt timeout |
| `WEBHOOK_MAX_ATTEMPTS` | 6 | attempts before dead letter |
| `WEBHOOK_BACKOFF_CAP_MINUTES` | 60 | backoff ceiling |
| `WEBHOOK_SWEEP_INTERVAL_MS` | 30000 | sweeper cadence |
| `WEBHOOK_SWEEP_BATCH_SIZE` | 50 | deliveries per sweep |

## Security

The SSRF guard (`urlGuard.ts`) blocks private, loopback, link-local, and metadata targets, resolving hostnames before checking. Private targets are allowed only with `WEBHOOK_ALLOW_PRIVATE_TARGETS=true`, which defaults to false (fail closed).

## Retention

Deliveries are pruned after 30 days when retention is enabled (`RETENTION_RULES`).

## Source files

- `apps/backend/prisma/schema.prisma`: `WebhookSubscription`, `WebhookDelivery`, enum `WebhookDeliveryStatus`
- `apps/backend/src/services/webhooks/WebhookDispatcher.ts`: sending
- `apps/backend/src/services/webhooks/WebhookSubscriptionService.ts`: subscription management
- `apps/backend/src/services/webhooks/WebhookSweeper.ts`: retry sweeper
- `apps/backend/src/services/webhooks/signing.ts`: signature scheme
- `apps/backend/src/services/webhooks/urlGuard.ts`: SSRF protection
- `apps/backend/src/services/webhooks/matching.ts`: which events a subscription receives
- `apps/backend/.env.example`: `WEBHOOK_*` tuning variables

## Related

- [Alerts, rules and notifications](./alerts-and-notifications.md)
- [Integrations (outgoing webhooks)](../user-guide/integrations.md)
- [Data retention](../self-hosting/data-retention.md)
