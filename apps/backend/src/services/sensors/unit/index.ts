export type { ChannelRule, SensorDraft, SensorRow } from 'fleet-telematics-engine';
export {
  applyChannelRules,
  channelOf,
  compileSensors,
  findSensorRow,
  hasOwnSensors,
  MAPPING_ID_PREFIX,
  mappingRow,
  previewSensor,
  resolveUnitSensors,
  storedAsRaw,
} from 'fleet-telematics-engine';
export {
  invalidateUnitSensors,
  mappingSensors,
  materializeUnitSensors,
} from './materialize.js';
export { returnToMapping } from './reset.js';
export { SENSOR_ROW_SELECT } from './select.js';
