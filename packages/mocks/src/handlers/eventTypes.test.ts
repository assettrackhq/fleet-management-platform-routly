import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';
import { eventTypes } from '../operations';

/**
 * The demo answers an org admin's edit of a system type the way the API does:
 * the display is kept as the organization's own, anything else is a 403.
 */
const url = (path: string) => `http://demo.test/api${path}`;

async function patch(id: string, body: Record<string, unknown>) {
  const response = await fetch(url(`/v1/admin/event-types/${id}`), {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

async function listed(id: string) {
  const response = await fetch(url('/v1/admin/event-types'));
  const { data } = (await response.json()) as { data: Record<string, unknown>[] };
  return data.find((row) => row.id === id);
}

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('event types in the demo', () => {
  // An Eco-driving type counts as a violation (#377); a door or a panic press is not driving style.
  it('keeps Door open and Panic button out of the Eco-driving domain', () => {
    const domains = eventTypes
      .filter((type) => ['Door open', 'Panic button'].includes(type.name))
      .map((type) => type.domain);

    expect(domains).toEqual(['GENERAL', 'GENERAL']);
  });

  const system = eventTypes[0];

  it('refuses a non-display field of a system type with a 403', async () => {
    const response = await patch(system.id, { name: 'Renamed', displayConfig: { priority: 3 } });

    expect(response.status).toBe(403);
    expect(response.body.detail).toContain('name');
    expect((await listed(system.id))?.name).toBe(system.name);
  });

  it("keeps a display change as the organization's own, and resets it", async () => {
    const response = await patch(system.id, { displayConfig: { color: 'event-red' } });

    expect(response.status).toBe(200);
    expect(response.body.displayOverridden).toBe(true);
    expect((await listed(system.id))?.displayConfig).toEqual({ color: 'event-red' });

    const reset = await fetch(url(`/v1/admin/event-types/${system.id}/display-override`), {
      method: 'DELETE',
    });
    expect(((await reset.json()) as Record<string, unknown>).displayOverridden).toBe(false);
    expect((await listed(system.id))?.displayConfig).toBeNull();
  });

  it('keeps every field of a type the organization created, its output included', async () => {
    const outputConfig = { sensors: ['speed', 'door'] };
    const created = await fetch(url('/v1/admin/event-types'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Harsh turn',
        slug: 'harsh-turn',
        domain: system.domain,
      }),
    });
    expect(created.status).toBe(201);
    const own = (await created.json()) as { id: string; isSystem: boolean };
    expect(own.isSystem).toBe(false);

    const response = await patch(own.id, { outputConfig });
    expect(response.status).toBe(200);
    expect((await listed(own.id))?.outputConfig).toEqual(outputConfig);
  });
});

describe('the event types list in the demo', () => {
  async function slugs(query: string) {
    const response = await fetch(url(`/v1/event-types?${query}`));
    const { data, count } = (await response.json()) as { data: { slug: string }[]; count: number };
    expect(count).toBe(data.length);
    return data.map((row) => row.slug);
  }

  it('searches name and slug without regard to case, as the API does', async () => {
    const found = await slugs('search=GEOFENCE');

    expect(found).toEqual(expect.arrayContaining(['geofence_enter', 'in-geofence']));
    expect(found).not.toContain('speeding');
    expect(await slugs('search=in-geo')).toEqual(['in-geofence']);
  });

  // The suite above adds one type of its own, so these compare the seeded rows.
  const seeded = (found: string[]) =>
    found.filter((slug) => eventTypes.some((type) => type.slug === slug));

  it('narrows to one domain', async () => {
    const { domain } = eventTypes[0];
    const inDomain = eventTypes.filter((type) => type.domain === domain).map((type) => type.slug);

    expect(inDomain.length).toBeLessThan(eventTypes.length);
    expect(seeded(await slugs(`domain=${domain}`))).toEqual(inDomain);
  });

  it('lists active types unless inactive ones are asked for', async () => {
    expect(seeded(await slugs(''))).toEqual(eventTypes.map((type) => type.slug));
    expect(await slugs('isActive=false')).toEqual([]);
  });
});

describe('the admin event types list in the demo', () => {
  async function count(query: string) {
    const response = await fetch(url(`/v1/admin/event-types?${query}`));
    return ((await response.json()) as { data: unknown[] }).data.length;
  }

  it('reads isActive=false as false, as the API does (#184)', async () => {
    const all = await count('');

    expect(all).toBeGreaterThan(0);
    expect(await count('isActive=true')).toBe(all);
    expect(await count('isActive=false')).toBe(0);
  });
});
