import type { RuValidation } from '../ru/validation.js';

export const enValidation: RuValidation = {
  validation: {
    required: 'Required',
    number: 'Enter a number',
    wholeNumber: 'Enter a whole number',
    notNegative: 'Must be 0 or greater',
    maxLength20: 'Must be 20 characters or less',
    maxLength50: 'Must be 50 characters or less',
    maxLength100: 'Must be 100 characters or less',
    maxLength500: 'Must be 500 characters or less',
    invalidEmail: 'Invalid email',
    invalidUrl: 'Must be a valid URL',
    httpUrl: 'Must start with http:// or https://',
    vinLength: 'VIN must be exactly 17 characters',
    vinFormat: 'Letters and numbers only, without I, O and Q',
    yearRange: 'Year must be between 1900 and 2100',
    fuelTankMax: 'Must be 1000 liters or less',
    speedLimitMax: 'Must be 300 km/h or less',
    dwellRange: 'From 1 to 1440 min',
    latRange: 'Latitude from −90 to 90',
    lonRange: 'Longitude from −180 to 180',
    radiusRange: 'Radius from 10 to 100,000 m',
  },
};
