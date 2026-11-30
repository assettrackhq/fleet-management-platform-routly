import { faker } from '../seeded';

/** The vehicles a Polish fleet actually runs, and the plates and colours they wear. */

export type Cat = 'truck' | 'reefer' | 'van' | 'pickup' | 'trailer';
export const TRUCKS: [string, string][] = [
  ['Mercedes-Benz', 'Actros 1851'],
  ['Volvo', 'FH16 750'],
  ['Scania', 'R 450'],
  ['MAN', 'TGX 18.510'],
  ['DAF', 'XF 480'],
  ['Renault', 'T High 520'],
  ['Iveco', 'S-Way 490'],
  ['Volvo', 'FH 460'],
];
export const REEFERS: [string, string][] = [
  ['Iveco', 'Eurocargo 120E'],
  ['MAN', 'TGM 18.290'],
  ['DAF', 'LF 290'],
  ['Mercedes-Benz', 'Atego 1224'],
];
export const VANS: [string, string][] = [
  ['Mercedes-Benz', 'Sprinter 316'],
  ['Ford', 'Transit 350'],
  ['Renault', 'Master'],
  ['Volkswagen', 'Crafter 35'],
  ['Iveco', 'Daily 35S'],
  ['Peugeot', 'Boxer'],
  ['Fiat', 'Ducato'],
  ['Citroën', 'Jumper'],
  ['Opel', 'Movano'],
];
export const PICKUPS: [string, string][] = [
  ['Toyota', 'Hilux'],
  ['Ford', 'Ranger'],
  ['Volkswagen', 'Amarok'],
];
/**
 * Towed, not driven — and the reason the status vocabulary depends on the asset
 * class. A trailer has no engine and no ignition line of its own, so "idling"
 * is not a state it can be in; a fleet of only vans never shows that.
 */
export const TRAILERS: [string, string][] = [
  ['Schmitz Cargobull', 'S.KO Cool'],
  ['Krone', 'Profi Liner'],
  ['Wielton', 'Curtain Master'],
  ['Kögel', 'Cargo Coil'],
];

const WARSAW_PLATES = ['WB', 'WD', 'WE', 'WI', 'WJ', 'WK', 'WN', 'WT', 'WU', 'WX', 'WY', 'WZ'];
export const plate = () =>
  `${faker.helpers.arrayElement(WARSAW_PLATES)} ${faker.string.numeric(4)}${faker.string.alpha({ length: 1, casing: 'upper' })}`;
export const COLORS = ['White', 'White', 'White', 'White', 'Blue', 'Silver', 'Graphite', 'Red'];
