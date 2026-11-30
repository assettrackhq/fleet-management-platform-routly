import { expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { app, DRIVER_KEY, prisma, testOrgId } from './driver-auto-id.fixture.js';
export function cases1() {
  it('identifies the driver, emits DRIVER_CHANGED, and attributes the trip', async () => {
    // Auto-identified driver carrying the telemetry key.
    const keyDriver = await prisma.driver.create({
      data: { name: 'Key Driver', organizationId: testOrgId, driverKey: DRIVER_KEY },
    });

    const DEVICE_ID = '987654001';
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { providerDeviceId: DEVICE_ID }),
        name: 'AutoId Vehicle',
        plateNumber: 'AUTOID-1',

        organizationId: testOrgId,
        archivedAt: null,
      },
    });

    const { processEvents } = await import('../../services/ingest/processing.js');
    const { saveEvents } = await import('../../services/ingest/index.js');

    const deviceKey = DEVICE_ID;
    const base = new Date('2024-03-01T08:00:00Z').getTime();

    // Build a short trip: ignition on + moving, carrying the driver key, then a
    // stop long enough for the trip to end.
    const makeMsg = (offsetSec: number, overrides: Record<string, unknown>) => ({
      message: {
        deviceId: DEVICE_ID,
        timestamp: new Date(base + offsetSec * 1000),
        lat: 40 + offsetSec * 0.0005,
        lon: -74 + offsetSec * 0.0005,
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
        driverKey: DRIVER_KEY,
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
      makeMsg(180, { speed: 42 }),
      // Two stationary samples, not one. Ignition-off does not end a trip on
      // the sample that reports it: `ignitionOffGraceMs` (60 s by default) has
      // to elapse first, so a flag that drops and recovers cannot cut one
      // journey into fragments. A single stop sample leaves the trip open.
      makeMsg(780, { speed: 0, ignition: false }),
      makeMsg(900, { speed: 0, ignition: false }),
    ];

    const { calculatorEvents, processingErrors } = await processEvents(
      app,
      contexts,
      new Set([deviceKey])
    );

    expect(processingErrors).toBe(0);

    // DRIVER_CHANGED emitted for the auto-identified driver.
    const driverChanged = calculatorEvents.find((e) => e.type === 'DRIVER_CHANGED');
    expect(driverChanged).toBeTruthy();
    expect(driverChanged?.data).toMatchObject({
      toDriverId: keyDriver.id,
      driverKey: DRIVER_KEY,
    });

    // Active driver persisted in Redis state for the vehicle.
    const active = await app.stateManager.getActiveDriver(vehicle.id);
    expect(active?.driverId).toBe(keyDriver.id);

    // A trip should have ended.
    const tripEnd = calculatorEvents.find((e) => e.type === 'TRIP_END');
    expect(tripEnd).toBeTruthy();

    // Persist events + trip metadata, then verify trip attribution.
    await saveEvents(app, calculatorEvents);

    const trip = await tripRows(prisma).findFirst({
      where: { vehicleId: vehicle.id },
      orderBy: { startTime: 'desc' },
    });
    expect(trip).toBeTruthy();
    // Trip attributed to the auto-identified driver.
    expect(trip?.driverId).toBe(keyDriver.id);
  });
}
