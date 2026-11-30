import { expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { app, prisma, testOrgId } from './driver-auto-id.fixture.js';
export function cases2() {
  it('falls back to the open assignment when no key resolves', async () => {
    const assignedDriver = await prisma.driver.create({
      data: { name: 'Assigned Driver', organizationId: testOrgId },
    });

    const DEVICE_ID = '987654002';
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { providerDeviceId: DEVICE_ID }),
        name: 'Fallback Vehicle',
        plateNumber: 'AUTOID-2',

        organizationId: testOrgId,
        archivedAt: null,
      },
    });
    // Set by hand before the drive: no key card ever names them.
    await prisma.driverAssignment.create({
      data: {
        organizationId: testOrgId,
        vehicleId: vehicle.id,
        driverId: assignedDriver.id,
        beganAt: new Date('2024-03-01T00:00:00Z'),
        source: 'MANUAL',
      },
    });

    const { processEvents } = await import('../../services/ingest/processing.js');
    const { saveEvents } = await import('../../services/ingest/index.js');

    const deviceKey = DEVICE_ID;
    const base = new Date('2024-03-02T08:00:00Z').getTime();

    const makeMsg = (offsetSec: number, overrides: Record<string, unknown>) => ({
      message: {
        deviceId: DEVICE_ID,
        timestamp: new Date(base + offsetSec * 1000),
        lat: 41 + offsetSec * 0.0005,
        lon: -73 + offsetSec * 0.0005,
        altitude: null,
        speed: 0,
        course: null,
        satellites: null,
        hdop: null,
        positionValid: true,
        ignition: true,
        movement: null,
        gsmSignal: null,
        batteryVoltage: null,
        externalVoltage: null,
        fuelLevel: null,
        mileage: null,
        // No driverKey at all.
        rawData: {},
        ...overrides,
      },
      vehicleId: vehicle.id,
      organizationId: testOrgId,
      deviceKey,
    });

    const contexts = [
      makeMsg(0, { speed: 0, ignition: true }),
      makeMsg(60, { speed: 40 }),
      makeMsg(120, { speed: 45 }),
      // Two stationary samples, not one. Ignition-off does not end a trip on
      // the sample that reports it: `ignitionOffGraceMs` (60 s by default) has
      // to elapse first, so a flag that drops and recovers cannot cut one
      // journey into fragments. A single stop sample leaves the trip open.
      makeMsg(780, { speed: 0, ignition: false }),
      makeMsg(900, { speed: 0, ignition: false }),
    ];

    const { calculatorEvents } = await processEvents(app, contexts, new Set([deviceKey]));

    // No DRIVER_CHANGED without a key.
    expect(calculatorEvents.find((e) => e.type === 'DRIVER_CHANGED')).toBeUndefined();

    await saveEvents(app, calculatorEvents);

    const trip = await tripRows(prisma).findFirst({
      where: { vehicleId: vehicle.id },
      orderBy: { startTime: 'desc' },
    });
    expect(trip).toBeTruthy();
    // Falls back to the driver on the open assignment.
    expect(trip?.driverId).toBe(assignedDriver.id);
  });
}
