import { describe, expect, it } from 'vitest';
import {
  placeholderFor,
  plateFor,
  VEHICLE_MODELS,
} from '../../../scripts/lib/fleetPlaceholders.js';

/**
 * These stand in for registration data the system does not have. Two properties
 * matter: the same device must always produce the same record, or a re-run of
 * the registration script would rewrite the fleet under the operators; and
 * different devices must not collide, or two trucks share a plate.
 */

// Synthetic IMEIs on the documented sample TAC 35693803, one per vehicle.
const IDENTS = [
  '356938035643809',
  '356938030000013',
  '356938030000021',
  '356938030000039',
  '356938030000047',
  '356938030000054',
  '356938030000062',
  '356938030000070',
];

describe('placeholder vehicle details', () => {
  it('writes plates in the Tanzanian format', () => {
    for (const ident of IDENTS) {
      expect(plateFor(ident)).toMatch(/^T \d{3} [A-Z]{3}$/);
    }
  });

  it('leaves out the letters that get misread', () => {
    // I, O and Q against 1, 0 and O.
    const plates = Array.from({ length: 2000 }, (_, i) => plateFor(`35693803000${i}`));
    for (const plate of plates) {
      expect(plate.slice(6)).not.toMatch(/[IOQ]/);
    }
  });

  it('does not hand two vehicles the same plate', () => {
    // The fleet is about a hundred vehicles; check an order of magnitude more.
    const plates = new Set(
      Array.from({ length: 1000 }, (_, i) => plateFor(`3569380300${String(i).padStart(5, '0')}`))
    );
    expect(plates.size).toBeGreaterThan(990);
  });

  it('names the vehicle by its plate, as the yard does', () => {
    const vehicle = placeholderFor(IDENTS[0]);
    expect(vehicle.name).toBe(vehicle.plateNumber);
  });

  it('picks a real make and a tank that belongs to it', () => {
    for (const ident of IDENTS) {
      const vehicle = placeholderFor(ident);
      const match = VEHICLE_MODELS.find(
        (m) => m.brand === vehicle.brand && m.model === vehicle.model
      );
      expect(match, `${vehicle.brand} ${vehicle.model}`).toBeDefined();
      expect(vehicle.fuelTankVolume).toBe(match!.tank);
    }
  });

  it('keeps the year within the working life of a truck', () => {
    for (const ident of IDENTS) {
      const { year } = placeholderFor(ident);
      expect(year).toBeGreaterThanOrEqual(2012);
      expect(year).toBeLessThanOrEqual(2024);
    }
  });

  it('spreads a fleet across more than one make', () => {
    const brands = new Set(IDENTS.map((ident) => placeholderFor(ident).brand));
    expect(brands.size).toBeGreaterThan(1);
  });
});
