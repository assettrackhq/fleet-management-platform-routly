import { describe, expect, it } from 'vitest';
import {
  app,
  authHeaders,
  createSubscription,
  headersFor,
  otherOrgId,
  prisma,
  serverUrl,
} from './context.js';
export function managementCases() {
  it('list never returns the raw secret (masked only)', async () => {
    await createSubscription({ eventTypeFilters: [] });
    const res = await app.inject({
      method: 'GET',
      url: '/v1/admin/webhooks',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].secret).toBeUndefined();
    expect(body.data[0].secretMasked).toMatch(/^••••/);
  });

  it('is strictly org-scoped: org A cannot see/modify org B subscriptions', async () => {
    // Create a subscription owned by the OTHER org directly in the DB.
    const otherSub = await prisma.webhookSubscription.create({
      data: { organizationId: otherOrgId, url: serverUrl, secret: 'whsec_other' },
    });

    // List as testOrg should not include the other org's subscription.
    const list = await app.inject({
      method: 'GET',
      url: '/v1/admin/webhooks',
      headers: authHeaders(),
    });
    const listed = JSON.parse(list.body).data as Array<{ id: string }>;
    expect(listed.find((s) => s.id === otherSub.id)).toBeUndefined();

    // GET by id is 404 across tenants.
    const get = await app.inject({
      method: 'GET',
      url: `/v1/admin/webhooks/${otherSub.id}`,
      headers: authHeaders(),
    });
    expect(get.statusCode).toBe(404);

    // DELETE across tenants is 404 and does not remove the row.
    const del = await app.inject({
      method: 'DELETE',
      url: `/v1/admin/webhooks/${otherSub.id}`,
      headers: authHeaders(),
    });
    expect(del.statusCode).toBe(404);
    const stillThere = await prisma.webhookSubscription.findUnique({ where: { id: otherSub.id } });
    expect(stillThere).not.toBeNull();
  });

  it('rotates the secret on PATCH { rotateSecret: true }', async () => {
    const created = await createSubscription({ eventTypeFilters: [] });
    const sub = JSON.parse(created.body);
    const before = await prisma.webhookSubscription.findUniqueOrThrow({ where: { id: sub.id } });

    const res = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/webhooks/${sub.id}`,
      headers: authHeaders(),
      payload: { rotateSecret: true },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.secret).toMatch(/^whsec_/);
    expect(body.secret).not.toBe(before.secret);

    const after = await prisma.webhookSubscription.findUniqueOrThrow({ where: { id: sub.id } });
    expect(after.secret).not.toBe(before.secret);
  });

  describe('role enforcement', () => {
    const anyId = '77d42c42-8543-5202-9978-f227f5acf70f';

    it('refuses a MANAGER on list, create and delete', async () => {
      const headers = headersFor('MANAGER');

      const list = await app.inject({
        method: 'GET',
        url: '/v1/admin/webhooks',
        headers,
      });
      expect(list.statusCode).toBe(403);

      const create = await app.inject({
        method: 'POST',
        url: '/v1/admin/webhooks',
        headers,
        payload: { url: serverUrl, eventTypeFilters: [] },
      });
      expect(create.statusCode).toBe(403);

      const del = await app.inject({
        method: 'DELETE',
        url: `/v1/admin/webhooks/${anyId}`,
        headers,
      });
      expect(del.statusCode).toBe(403);
    });

    it('refuses a plain USER on list', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/v1/admin/webhooks',
        headers: headersFor('USER'),
      });
      expect(res.statusCode).toBe(403);
    });
  });
}
