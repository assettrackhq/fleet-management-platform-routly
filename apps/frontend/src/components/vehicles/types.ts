import type { ParseKeys } from 'i18next';
// The colour swatches. `labelKey`, not `label`: the swatch is a circle of
// paint and the word is its only accessible name, so it has to be in the
// reader's language.
export const VEHICLE_COLORS: { value: string; labelKey: ParseKeys; hex: string }[] = [
  { value: 'black', labelKey: 'colors.black', hex: '#000000' },
  { value: 'white', labelKey: 'colors.white', hex: '#FFFFFF' },
  { value: 'silver', labelKey: 'colors.silver', hex: '#C0C0C0' },
  { value: 'gray', labelKey: 'colors.gray', hex: '#808080' },
  { value: 'red', labelKey: 'colors.red', hex: '#FF0000' },
  { value: 'blue', labelKey: 'colors.blue', hex: '#0000FF' },
  { value: 'green', labelKey: 'colors.green', hex: '#008000' },
  { value: 'yellow', labelKey: 'colors.yellow', hex: '#FFFF00' },
  { value: 'orange', labelKey: 'colors.orange', hex: '#FFA500' },
  { value: 'brown', labelKey: 'colors.brown', hex: '#8B4513' },
];

// Common vehicle brands
export const VEHICLE_BRANDS = [
  'Audi',
  'BMW',
  'Chevrolet',
  'Citroen',
  'DAF',
  'Fiat',
  'Ford',
  'Honda',
  'Hyundai',
  'Iveco',
  'Kia',
  'MAN',
  'Mazda',
  'Mercedes-Benz',
  'Mitsubishi',
  'Nissan',
  'Opel',
  'Peugeot',
  'Renault',
  'Scania',
  'Skoda',
  'Subaru',
  'Suzuki',
  'Toyota',
  'Volkswagen',
  'Volvo',
];
