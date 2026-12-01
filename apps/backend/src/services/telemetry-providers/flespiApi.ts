import {
  checkToken as checkFlespiToken,
  listChannels as listFlespiChannels,
  listDevices as listFlespiDevices,
} from 'fleet-telematics-ingest';
import { config } from '../../config/env.js';

/** The Flespi registry calls, pointed at this deployment's `FLESPI_API_URL`. */

export const listChannels = (token: string) => listFlespiChannels(token, config.FLESPI_API_URL);
export const listDevices = (token: string) => listFlespiDevices(token, config.FLESPI_API_URL);
export const checkToken = (token: string) => checkFlespiToken(token, config.FLESPI_API_URL);
