import type { FuelType, OwnershipStatus, VehicleType } from '@routly/shared';
import type { Cat } from './catalog';
import { iso } from './primitives';

const DAY = 86_400_000;

const TYPE: Record<Cat, VehicleType> = {
  truck: 'TRUCK',
  reefer: 'TRUCK',
  van: 'VAN',
  pickup: 'CAR',
  trailer: 'TRAILER',
};

const PAYLOAD: Record<Cat, number> = {
  truck: 24_000,
  reefer: 9_000,
  van: 1_200,
  pickup: 900,
  trailer: 27_000,
};

/**
 * The unit properties #108 added, for one demo asset.
 *
 * Derived from the class and the position in the plan, never drawn from
 * faker: a new draw would shift every value seeded after it. A trailer gets
 * no fuel, no engine hours, and a tracker mapping without fuel or ignition.
 */
export function demoProfile(cat: Cat, index: number) {
  const towed = cat === 'trailer';
  const fuelType: FuelType | null = towed ? null : cat === 'pickup' ? 'PETROL' : 'DIESEL';
  return {
    customFields: {
      cost_centre: ['North', 'South', 'Depot'][index % 3],
      leasing_contract_no: `LEASE-2026-${String(index + 1).padStart(4, '0')}`,
      ...(cat === 'truck' || cat === 'reefer' ? { tachograph_calibration_due: '2027-04-15' } : {}),
    },
    vehicleType: TYPE[cat],
    fuelType,
    payloadKg: PAYLOAD[cat],
    ownershipStatus: (cat === 'van' ? 'OPERATING_LEASE' : 'OWNED') as OwnershipStatus,
    emissionStandard: towed ? null : ('Euro 6d' as const),
    grossWeightKg: { truck: 40_000, reefer: 18_000, van: 3500, pickup: 3200, trailer: 39_000 }[cat],
    lengthMm: { truck: 16_500, reefer: 10_000, van: 6000, pickup: 5300, trailer: 13_600 }[cat],
    widthMm: cat === 'van' || cat === 'pickup' ? 2050 : 2550,
    heightMm: cat === 'pickup' ? 1850 : cat === 'van' ? 2600 : 4000,
    initialEngineHours: towed ? null : 400 + index * 37,
    // Spread over the coming year, a few already close enough to warn about.
    registrationExpiry: iso(new Date(Date.now() + (12 + index * 13) * DAY)),
    icon: null,
    notes: null,
    simPhone: `+48 512 ${String(300 + index * 7).padStart(3, '0')} ${String(100 + index).padStart(3, '0')}`,
    deviceInstalledAt: iso(new Date(Date.now() - (200 + index * 11) * DAY)),
  };
}
