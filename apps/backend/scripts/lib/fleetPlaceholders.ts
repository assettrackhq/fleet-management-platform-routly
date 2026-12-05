/**
 * Plausible placeholder details for a vehicle known only by its tracker's IMEI.
 *
 * A fleet listed as "Truck 001" through "Truck 059" with plates "XX001XX" is
 * unreadable: nobody can tell one row from another, and the screens look like
 * a seeding script rather than an operation. These fill in what a dispatcher
 * would recognise — a plate, a make, a model, a year, a colour.
 *
 * Everything is derived from the IMEI, so a device always yields the same
 * record, the same record can be traced back to its device, and re-running the
 * registration script changes nothing. They remain placeholders: replace them
 * with the real registration data when it exists.
 *
 * Nothing here feeds a calculation. Under this fleet's sensor mapping fuel
 * arrives already in litres, so `fuelTankVolume` is documentation rather than a
 * conversion factor, and the speed limit — which does decide whether a speeding
 * event fires — is deliberately not set here.
 */

export interface VehicleModel {
  brand: string;
  model: string;
  /** Manufacturer's usual tank, litres. */
  tank: number;
  /** Relative frequency in a fleet of this kind. */
  weight: number;
}

/**
 * Heavy haulage as it runs around Dar es Salaam, with a couple of light
 * vehicles. The tanks sit in the range the sensors actually report, 224-465 L.
 */
export const VEHICLE_MODELS: VehicleModel[] = [
  { brand: 'Scania', model: 'R500', tank: 400, weight: 5 },
  { brand: 'Scania', model: 'G460', tank: 380, weight: 4 },
  { brand: 'Volvo', model: 'FH16', tank: 460, weight: 4 },
  { brand: 'Volvo', model: 'FM 440', tank: 400, weight: 3 },
  { brand: 'Mercedes-Benz', model: 'Actros 2645', tank: 390, weight: 4 },
  { brand: 'MAN', model: 'TGS 33.440', tank: 400, weight: 3 },
  { brand: 'DAF', model: 'XF 105', tank: 430, weight: 2 },
  { brand: 'Iveco', model: 'Trakker 380', tank: 350, weight: 2 },
  { brand: 'Hino', model: '500 FM', tank: 240, weight: 3 },
  { brand: 'Isuzu', model: 'FVR 34', tank: 230, weight: 3 },
  { brand: 'Mitsubishi Fuso', model: 'FN 61', tank: 225, weight: 2 },
  { brand: 'Toyota', model: 'Land Cruiser 79', tank: 130, weight: 1 },
  { brand: 'Toyota', model: 'Hilux', tank: 80, weight: 1 },
];

const COLOURS = ['White', 'White', 'White', 'Blue', 'Red', 'Silver', 'Yellow', 'Green'];

/** Tanzanian civilian plates read `T ### ABC`. I, O and Q are left out: too easily misread. */
const PLATE_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';

const EARLIEST_YEAR = 2012;
const YEAR_SPAN = 12;

/** FNV-1a. Any stable hash would do; this one needs no dependency. */
function hash(seed: string, salt: string): number {
  let h = 0x811c9dc5;
  for (const character of `${salt}:${seed}`) {
    h ^= character.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function pick<T>(list: readonly T[], seed: string, salt: string): T {
  return list[hash(seed, salt) % list.length];
}

/** The weighted model pool, expanded once. */
const MODEL_POOL: VehicleModel[] = VEHICLE_MODELS.flatMap((model) =>
  Array<VehicleModel>(model.weight).fill(model)
);

export function plateFor(ident: string): string {
  const digits = String(hash(ident, 'plate-digits') % 1000).padStart(3, '0');
  const letters = Array.from(
    { length: 3 },
    (_, index) => PLATE_LETTERS[hash(ident, `plate-letter-${index}`) % PLATE_LETTERS.length]
  ).join('');
  return `T ${digits} ${letters}`;
}

export interface VehiclePlaceholder {
  /** Operators call a truck by its plate, so that is its name here too. */
  name: string;
  plateNumber: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  fuelTankVolume: number;
}

export function placeholderFor(ident: string): VehiclePlaceholder {
  const { brand, model, tank } = pick(MODEL_POOL, ident, 'model');
  const plateNumber = plateFor(ident);

  return {
    name: plateNumber,
    plateNumber,
    brand,
    model,
    year: EARLIEST_YEAR + (hash(ident, 'year') % YEAR_SPAN),
    color: pick(COLOURS, ident, 'colour'),
    fuelTankVolume: tank,
  };
}
