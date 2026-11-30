import { fixtureUuid } from '../fixtureUuid';
import { faker } from '../seeded';

/** The seed, and the small helpers every other fixture file is built from. */

faker.seed(20260603);

export const iso = (d: Date) => d.toISOString();
export const id = (prefix: string) => fixtureUuid(`${prefix}_${faker.string.alphanumeric(18)}`);
export const CENTER = { lat: 52.2297, lon: 21.0122 }; // Warsaw
export const near = (base: number, spread: number) =>
  base + faker.number.float({ min: -spread, max: spread, fractionDigits: 5 });

export const COMPANY = {
  id: fixtureUuid('org_demo_fleet'),
  name: 'Routly Logistics',
  slug: 'routly-logistics',
};
