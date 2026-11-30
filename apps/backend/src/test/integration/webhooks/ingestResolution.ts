import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { getDeviceIndex } from '../../../services/ingest/deviceIndex.js';
import { normalizeMessages } from '../../../services/ingest/processing.normalize.js';
import { getProvider } from '../../../services/telemetry-providers/index.js';
import { installed } from '../../deviceRows.js';
import { app, describeIntegration } from './context.js';

const IDENT = '359633100200001';
const SECRET = 'issue-200-flespi';

/** The real cached index and ingress route own the no-query-per-message contract. */
export function ingestResolutionCases() {
  describeIntegration('Device identity resolution in Flespi ingress', () => {
    let orgId: string;
    let vehicleId: string;
    const original = process.env.FLESPI_WEBHOOK_SECRET;

    beforeAll(async () => {
      process.env.FLESPI_WEBHOOK_SECRET = SECRET;
      const org = await app.prisma.organization.create({
        data: { name: 'Device identity resolution', slug: 'test-webhooks-device-200' },
      });
      orgId = org.id;
      const vehicle = await app.prisma.vehicle.create({
        data: {
          name: IDENT,
          plateNumber: 'DEVICE-200',
          organizationId: orgId,
          ...installed(orgId, { ident: IDENT, provider: 'flespi' }),
        },
      });
      vehicleId = vehicle.id;
      await app.cache.delete('device-index:v2');
    });
    afterAll(async () => {
      vi.restoreAllMocks();
      if (orgId) await app.prisma.organization.delete({ where: { id: orgId } });
      if (original === undefined) delete process.env.FLESPI_WEBHOOK_SECRET;
      else process.env.FLESPI_WEBHOOK_SECRET = original;
    });

    function post(timestamp: number) {
      return app.inject({
        method: 'POST',
        url: '/webhook/flespi',
        headers: { 'x-webhook-secret': SECRET },
        payload: [
          {
            ident: IDENT,
            timestamp,
            'position.latitude': 52.23,
            'position.longitude': 21.01,
            'position.speed': 0,
          },
        ],
      });
    }

    it('resolves the device vehicle from a warmed index without per-message database reads', async () => {
      const response = await post(Math.floor(Date.now() / 1000));
      expect(response.statusCode, response.body).toBe(200);
      const index = await getDeviceIndex(app);
      expect(index.byIdent.get(IDENT)?.vehicleId).toBe(vehicleId);
      const vehicles = vi.spyOn(app.prisma.vehicle, 'findMany');
      const vehicle = vi.spyOn(app.prisma.vehicle, 'findUnique');
      const firstVehicle = vi.spyOn(app.prisma.vehicle, 'findFirst');
      const firstDevice = vi.spyOn(app.prisma.device, 'findFirst');
      const devices = vi.spyOn(app.prisma.device, 'findMany');
      const device = vi.spyOn(app.prisma.device, 'findUnique');
      try {
        const timestamp = Math.floor(Date.now() / 1000);
        for (let i = 0; i < 3; i++) {
          const cached = await getDeviceIndex(app);
          const provider = getProvider('flespi');
          if (!provider) throw new Error('Flespi provider not registered');
          const normalized = normalizeMessages(
            app,
            [
              {
                ident: IDENT,
                timestamp: timestamp + i * 10,
                'position.latitude': 52.23,
                'position.longitude': 21.01,
                'position.speed': 0,
              },
            ],
            cached,
            provider
          );
          expect(normalized.messageContexts[0]?.vehicleId).toBe(vehicleId);
          expect((await getDeviceIndex(app)).byIdent.get(IDENT)?.vehicleId).toBe(vehicleId);
        }
        expect(vehicles).not.toHaveBeenCalled();
        expect(vehicle).not.toHaveBeenCalled();
        expect(firstVehicle).not.toHaveBeenCalled();
        expect(firstDevice).not.toHaveBeenCalled();
        expect(devices).not.toHaveBeenCalled();
        expect(device).not.toHaveBeenCalled();
      } finally {
        vi.restoreAllMocks();
      }
    });

    it('does not match that ident to a vehicle after its device is removed', async () => {
      await app.prisma.device.deleteMany({ where: { assignments: { some: { vehicleId } } } });
      await app.cache.delete('device-index:v2');
      expect((await getDeviceIndex(app)).byIdent.has(IDENT)).toBe(false);
      const unmatched = vi.spyOn(app.metrics, 'incWebhookUnmatched');
      try {
        const response = await post(Math.floor(Date.now() / 1000) + 60);
        expect(response.statusCode, response.body).toBe(200);
        expect(unmatched).toHaveBeenCalledWith(1);
        expect(await app.prisma.vehicle.count({ where: { id: vehicleId } })).toBe(1);
      } finally {
        unmatched.mockRestore();
      }
    });
  });
}
