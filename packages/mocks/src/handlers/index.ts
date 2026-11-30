import { accountHandlers } from './account';
import { apiKeyHandlers } from './apiKeys';
import { customFieldHandlers } from './customFields';
import { deviceCommandHandlers } from './deviceCommands';
import { deviceHandlers } from './devices';
import { directoryWriteHandlers } from './directoryWrites';
import { eventActionHandlers } from './eventActions';
import { eventTypeHandlers } from './eventTypes';
import { fallbackHandlers } from './fallback';
import { fleetHandlers } from './fleet';
import { journalHandlers } from './journal';
import { maintenanceHandlers } from './maintenance';
import { neighbourHandlers } from './neighbours';
import { operationsHandlers } from './operations';
import { realtimeHandlers } from './realtime';
import { recordDetailHandlers } from './recordDetail';
import { recordHandlers } from './records';
import { sensorHandlers } from './sensors';
import { vehicleDataHandlers } from './vehicleData';
import { vehicleEditHandlers } from './vehicleEdits';

/**
 * MSW request handlers — a fake Routly backend served from the seeded fixtures.
 * Order matters: MSW takes the FIRST match, so specific paths precede `/:id`
 * and the generic fallbacks come last. `*` prefixes match any API base URL.
 *
 * The groups below are spread in the order they were written in, which is the
 * order MSW reads them in; `fallbackHandlers` matches everything and stays last.
 */
export const handlers = [
  ...customFieldHandlers,
  ...accountHandlers,
  ...apiKeyHandlers,
  ...deviceCommandHandlers,
  ...deviceHandlers,
  ...directoryWriteHandlers,
  ...eventActionHandlers,
  ...eventTypeHandlers,
  ...fleetHandlers,
  ...journalHandlers,
  ...maintenanceHandlers,
  ...neighbourHandlers,
  ...operationsHandlers,
  ...realtimeHandlers,
  ...recordDetailHandlers,
  ...recordHandlers,
  ...sensorHandlers,
  ...vehicleDataHandlers,
  ...vehicleEditHandlers,
  ...fallbackHandlers,
];
