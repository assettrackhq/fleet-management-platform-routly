import { CHANNEL_NAMES } from '@routly/shared';
import { channelOf, mappingRow, type SensorDraft } from '../../../services/sensors/unit/index.js';

/** A mapping sensor as the API answers it: the shape of a stored one. */
export function presentMappingSensor(draft: SensorDraft, vehicleId: string, at: string) {
  const row = mappingRow(draft);
  const channel = channelOf(row);
  return {
    ...row,
    vehicleId,
    smoothing: 0,
    showInTooltip: true,
    showInTable: true,
    description: null,
    channel: channel ? CHANNEL_NAMES[channel] : null,
    createdAt: at,
    updatedAt: at,
  };
}
