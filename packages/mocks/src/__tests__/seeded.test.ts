import { describe, expect, it } from 'vitest';
import { faker } from '../seeded';

/**
 * The demo's whole contract is that it looks the same every time. A fleet that
 * renames itself when someone pulls to refresh is not a demo, it is a bug
 * report — and an App Store reviewer would be the one to file it.
 */
describe('the seeded generator', () => {
  const sample = () => ({
    int: faker.number.int({ min: 0, max: 1_000_000 }),
    float: faker.number.float({ min: -1, max: 1, fractionDigits: 5 }),
    name: faker.person.fullName(),
    vin: faker.vehicle.vin(),
    plate: faker.string.alpha({ length: 1, casing: 'upper' }),
    pick: faker.helpers.arrayElement(['a', 'b', 'c', 'd'] as const),
  });

  it('gives the same fleet for the same seed', () => {
    faker.seed(20260603);
    const first = Array.from({ length: 25 }, sample);
    faker.seed(20260603);
    const second = Array.from({ length: 25 }, sample);

    expect(second).toEqual(first);
  });

  it('gives a different fleet for a different seed', () => {
    faker.seed(1);
    const one = Array.from({ length: 10 }, sample);
    faker.seed(2);
    const two = Array.from({ length: 10 }, sample);

    expect(two).not.toEqual(one);
  });

  it('stays inside the bounds it is given', () => {
    faker.seed(7);
    for (let i = 0; i < 500; i += 1) {
      const int = faker.number.int({ min: 3, max: 9 });
      expect(int).toBeGreaterThanOrEqual(3);
      expect(int).toBeLessThanOrEqual(9);
      expect(Number.isInteger(int)).toBe(true);

      const float = faker.number.float({ min: -2.5, max: 2.5, fractionDigits: 2 });
      expect(float).toBeGreaterThanOrEqual(-2.5);
      expect(float).toBeLessThanOrEqual(2.5);
    }
  });

  it('reaches both ends of a range rather than hugging the middle', () => {
    faker.seed(11);
    const seen = new Set(
      Array.from({ length: 400 }, () => faker.helpers.arrayElement(['a', 'b', 'c', 'd'] as const))
    );
    expect(seen.size).toBe(4);
  });

  /** A VIN never carries I, O or Q — too easily read as 1 and 0. */
  it('writes a VIN a vehicle could actually wear', () => {
    faker.seed(3);
    for (let i = 0; i < 200; i += 1) {
      const vin = faker.vehicle.vin();
      expect(vin).toHaveLength(17);
      expect(vin).toMatch(/^[A-HJ-NPR-Z0-9]{17}$/);
    }
  });

  it('writes an email an address parser would accept', () => {
    faker.seed(5);
    for (let i = 0; i < 100; i += 1) {
      expect(faker.internet.email()).toMatch(/^[a-z]+\.[a-z]+@[a-z.]+$/);
    }
  });

  it('places its dates on the side of now that they claim', () => {
    faker.seed(9);
    const now = Date.now();
    expect(faker.date.past({ years: 1 }).getTime()).toBeLessThanOrEqual(now);
    expect(faker.date.recent({ days: 7 }).getTime()).toBeLessThanOrEqual(now);
    expect(faker.date.soon({ days: 7 }).getTime()).toBeGreaterThanOrEqual(now);
    expect(faker.date.future({ years: 1 }).getTime()).toBeGreaterThanOrEqual(now);
  });
});

/**
 * Polish surnames ending -ski, -cki or -dzki agree with their bearer. A woman
 * called "Zieliński" is a mistake a Polish reader sees at a glance, and the
 * demo fleet is what an App Store reviewer looks at.
 */
describe('driver names', () => {
  const WOMEN = [
    'Anna',
    'Katarzyna',
    'Magdalena',
    'Agnieszka',
    'Joanna',
    'Barbara',
    'Ewa',
    'Monika',
    'Alicja',
    'Zofia',
  ];

  it('declines a surname to match the given name', () => {
    faker.seed(20260603);
    for (let i = 0; i < 300; i += 1) {
      const [given, surname] = faker.person.fullName().split(' ');
      if (!/ski$|cki$|dzki$|ska$|cka$|dzka$/.test(surname)) continue;
      expect(surname.endsWith('a')).toBe(WOMEN.includes(given));
    }
  });

  it('produces both men and women', () => {
    faker.seed(4);
    const given = Array.from({ length: 100 }, () => faker.person.fullName().split(' ')[0]);
    expect(given.some((name) => WOMEN.includes(name))).toBe(true);
    expect(given.some((name) => !WOMEN.includes(name))).toBe(true);
  });
});
