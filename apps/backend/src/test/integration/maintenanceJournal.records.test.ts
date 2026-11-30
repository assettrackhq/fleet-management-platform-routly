import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, it } from 'vitest';
import { describeIntegration, upload, useJournalOrgs } from './maintenanceJournal.fixtures.js';

describeIntegration('Maintenance journal', () => {
  const ctx = useJournalOrgs('records');
  const { admin } = ctx;

  it('keeps cost and positions from disagreeing', async () => {
    const created = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: admin(),
      payload: {
        vehicleId: ctx.v1,
        name: 'Brakes',
        performedAt: '2026-09-05T10:00:00Z',
        items: [{ kind: 'PART', description: 'Pads', quantity: 2, unitPrice: 40 }],
      },
    });
    const id = JSON.parse(created.body).id;
    const patch = (payload: Record<string, unknown>) =>
      ctx.app.inject({
        method: 'PATCH',
        url: `/v1/maintenance/records/${id}`,
        headers: admin(),
        payload,
      });
    expect((await patch({ cost: 10 })).statusCode).toBe(400);
    const cleared = await patch({ items: [] });
    expect(cleared.statusCode).toBe(200);
    expect(JSON.parse(cleared.body).cost).toBe('80.00');
    expect((await patch({ cost: 75 })).statusCode).toBe(200);
  });

  it('refuses dates that are not dates with 400, not 500', async () => {
    for (const from of ['2026-13-45', '2026-02-30', 'yesterday']) {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/maintenance/records?from=${from}`,
        headers: admin(),
      });
      expect(response.statusCode).toBe(400);
    }
  });

  it('dedupes bulk ids and bulk vehicles', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: { organizationId: ctx.orgId, vehicleId: ctx.v1, name: 'Dup', performedAt: new Date() },
    });
    const deleted = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records/bulk-delete',
      headers: admin(),
      payload: { ids: [record.id, record.id] },
    });
    expect(deleted.statusCode).toBe(200);
    expect(JSON.parse(deleted.body).deleted).toBe(1);

    const bulk = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/plans/bulk',
      headers: admin(),
      payload: { vehicleIds: [ctx.v1, ctx.v1], name: 'Tyres', intervalDays: 90 },
    });
    expect(bulk.statusCode).toBe(201);
    expect(JSON.parse(bulk.body).created).toHaveLength(1);
  });

  it('serves a Cyrillic file name and removes the file with its record', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: { organizationId: ctx.orgId, vehicleId: ctx.v1, name: 'Счёт', performedAt: new Date() },
    });
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(64)]);
    const { payload, headers } = upload('Счёт №5', pdf);
    const posted = await ctx.app.inject({
      method: 'POST',
      url: `/v1/maintenance/records/${record.id}/attachments`,
      headers: { ...admin(), ...headers },
      payload,
    });
    expect(posted.statusCode).toBe(201);
    const attachment = JSON.parse(posted.body).data[0];
    const row = await ctx.prisma.maintenanceAttachment.findUniqueOrThrow({
      where: { id: attachment.id },
    });
    // The extension is what the bytes are, not what the name says.
    expect(row.storageKey.endsWith('.pdf')).toBe(true);

    const download = await ctx.app.inject({
      method: 'GET',
      url: `/v1/maintenance/records/${record.id}/attachments/${attachment.id}`,
      headers: admin(),
    });
    expect(download.statusCode).toBe(200);
    const disposition = String(download.headers['content-disposition']);
    expect(disposition).toContain('filename="____ _5"');
    expect(disposition).toContain(`filename*=UTF-8''${encodeURIComponent('Счёт №5')}`);

    const removed = await ctx.app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/records/${record.id}`,
      headers: admin(),
    });
    expect(removed.statusCode).toBe(204);
    const left = await readdir(path.join(ctx.storageDir, 'org', ctx.orgId, 'maintenance'));
    expect(left).toHaveLength(0);
  });

  it('exports CSV with ISO dates and defused formulas', async () => {
    await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: '=HYPERLINK("http://evil")',
        performedAt: new Date('2026-09-09T10:00:00Z'),
      },
    });
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/v1/maintenance/records/export?format=csv&vehicleId=${ctx.v1}`,
      headers: admin(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('"2026-09-09T10:00:00.000Z"');
    expect(response.body).not.toContain('"""');
    expect(response.body).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });
});
