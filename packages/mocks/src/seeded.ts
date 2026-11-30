/**
 * The seeded generator behind the demo fleet.
 *
 * This was `@faker-js/faker`, and it was the second-largest thing in the mobile
 * bundle: 2.0 MB of 11.5 MB, more than the router, to invent twenty-four
 * vehicles and their week. Measured from the release build's source map, not
 * guessed. `fakerPL` costs what it costs because it carries a locale — every
 * Polish given name, surname, street and city — and the demo uses about a
 * dozen of each.
 *
 * So: the same dozen methods, backed by a small PRNG and word lists sized for
 * a demo. The call sites in `data.ts` and its neighbours are unchanged; only
 * the values differ, which for seeded demo data is the point rather than a
 * problem.
 *
 * Determinism matters as much as size. The demo has to look the same on every
 * reload — a fleet that renames itself when someone pulls to refresh is not a
 * demo, it is a bug report. `mulberry32` is used because it is four lines, has
 * a full 2^32 period, and passes the only test that matters here: the same
 * seed gives the same fleet.
 */

import { drawFullName, forgetDrawnNames, MENS_NAMES, SURNAMES, WOMENS_NAMES } from './seededNames';

let state = 0;

/** Deterministic, uniform in [0, 1). Four lines and a 2^32 period. */
function random(): number {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const between = (min: number, max: number) => min + random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];

const DAY_MS = 86_400_000;
const YEAR_MS = 365 * DAY_MS;

const STREETS = [
  'Marszałkowska',
  'Puławska',
  'Grójecka',
  'Wolska',
  'Żelazna',
  'Chłodna',
  'Targowa',
  'Świętokrzyska',
  'Kasprzaka',
  'Modlińska',
  'Radzymińska',
  'Górczewska',
] as const;

const CITIES = [
  'Warszawa',
  'Kraków',
  'Łódź',
  'Wrocław',
  'Poznań',
  'Gdańsk',
  'Szczecin',
  'Bydgoszcz',
  'Lublin',
  'Katowice',
] as const;

const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
const ALPHANUMERIC = `${ALPHA}0123456789`;
/** A VIN never contains I, O or Q — they are too easily read as 1 and 0. */
const VIN_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';

const chars = (alphabet: string, length: number) =>
  Array.from({ length }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');

/** Latin, lowercase, no diacritics — what an email address can carry. */
const asciiFold = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();

/**
 * The shape `@faker-js/faker` presented, narrowed to what the demo calls. Kept
 * identical so the call sites did not have to change — and so that swapping it
 * back, if a demo ever needs real breadth, is one import.
 */
export const faker = {
  seed(value: number) {
    state = value | 0;
    forgetDrawnNames();
  },

  datatype: {
    boolean: (probability = 0.5) => random() < probability,
  },

  number: {
    int: ({ min, max }: { min: number; max: number }) => Math.floor(between(min, max + 1)),
    float: ({
      min,
      max,
      fractionDigits,
    }: {
      min: number;
      max: number;
      fractionDigits?: number;
    }) => {
      const value = between(min, max);
      return fractionDigits === undefined ? value : Number(value.toFixed(fractionDigits));
    },
  },

  date: {
    recent: ({ days = 1 }: { days?: number } = {}) =>
      new Date(Date.now() - random() * days * DAY_MS),
    past: ({ years = 1 }: { years?: number } = {}) =>
      new Date(Date.now() - random() * years * YEAR_MS),
    soon: ({ days = 1 }: { days?: number } = {}) => new Date(Date.now() + random() * days * DAY_MS),
    future: ({ years = 1 }: { years?: number } = {}) =>
      new Date(Date.now() + random() * years * YEAR_MS),
  },

  helpers: {
    arrayElement: pick,
  },

  string: {
    /** Faker accepts a count or an options object; the demo uses both. */
    alpha: (options: number | { length: number; casing?: 'upper' | 'lower' }) => {
      const { length, casing } =
        typeof options === 'number' ? { length: options, casing: undefined } : options;
      const value = chars(ALPHA, length);
      return casing === 'upper' ? value.toUpperCase() : value;
    },
    alphanumeric: (length: number) => chars(ALPHANUMERIC, length),
    numeric: (length: number) => chars('0123456789', length),
  },

  person: {
    /** Without replacement since the last `seed` (`seededNames.ts`). */
    fullName: () => drawFullName(random),
  },

  internet: {
    email: () =>
      `${asciiFold(pick([...MENS_NAMES, ...WOMENS_NAMES]))}.${asciiFold(pick(SURNAMES))}@routly.example`,
  },

  phone: {
    number: () =>
      `+48 ${chars('0123456789', 3)} ${chars('0123456789', 3)} ${chars('0123456789', 3)}`,
  },

  location: {
    city: () => pick(CITIES),
    street: () => pick(STREETS),
  },

  vehicle: {
    vin: () => chars(VIN_ALPHABET, 17),
  },
};
