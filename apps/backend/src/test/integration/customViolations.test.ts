/**
 * A configured eco-driving event type is a violation (#116): once its
 * intervals carry the weight ingest stamps, the violations table counts them
 * for its own organisation and for nobody else's.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { violationMetricsOf } from '../../services/driving/customViolations.js';

Object.assign(process.env, { SKIP_AUTH: 'true', NODE_ENV: 'test' });

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUGS = ['itest-116-a', 'itest-116-b'];
const SLUG = 'itest-116-tailgating';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgA: string;
let orgB: string;

const as = (organizationId: string) => ({
  'x-test-org-id': organizationId,
  'x-test-role': 'ADMIN',
});
const period = 'from=2026-10-01T00:00:00Z&to=2026-10-31T00:00:00Z';
const violations = async (organizationId: string) =>
  (
    await app.inject({
      url: `/v1/analytics/driving/violations?${period}`,
      headers: as(organizationId),
    })
  ).json();

describeIntegration('Configured eco-driving violations', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await prisma.organization.deleteMany({ where: { slug: { in: SLUGS } } });
    orgA = (await prisma.organization.create({ data: { name: 'A', slug: SLUGS[0] } })).id;
    orgB = (await prisma.organization.create({ data: { name: 'B', slug: SLUGS[1] } })).id;

    const type = await prisma.eventTypeConfig.create({
      data: {
        name: 'Tailgating',
        slug: SLUG,
        domain: 'ECO_DRIVING',
        organizationId: orgA,
        triggerType: 'THRESHOLD',
        triggerConfig: { field: 'itest.gap', operator: 'lt', value: 1 },
        severity: 'HIGH',
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'T116-A', organizationId: orgA },
    });
    await prisma.activity.create({
      data: {
        organizationId: vehicle.organizationId,
        vehicleId: vehicle.id,
        type: type.slug,
        begin: new Date('2026-10-10T10:00:00Z'),
        end: new Date('2026-10-10T10:00:00Z'),
        severity: 'HIGH',
        metrics: violationMetricsOf(type),
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.eventTypeConfig.deleteMany({ where: { slug: SLUG } });
      await prisma.organization.deleteMany({ where: { slug: { in: SLUGS } } });
    }
    if (app) await app.close();
  });

  it('lists the weighted interval of the organisation’s own type as a violation', async () => {
    const body = await violations(orgA);

    expect(body.rows).toHaveLength(1);
    expect(body.rows[0]).toMatchObject({ criterion: { slug: SLUG }, tier: 3 });
  });

  it('keeps it out of another organisation’s violations', async () => {
    expect((await violations(orgB)).rows).toEqual([]);
  });
});
