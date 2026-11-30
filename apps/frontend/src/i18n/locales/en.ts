import { enAdmin } from './en/admin.js';
import { enApiKeys } from './en/apiKeys.js';
import { enAuth } from './en/auth.js';
import { enCommands } from './en/commands.js';
import { enCommon } from './en/common.js';
import { enCustomFields } from './en/customFields.js';
import { enDrilldown } from './en/drilldown.js';
import { enDrivers } from './en/drivers.js';
import { enEvents } from './en/events.js';
import { enFleet } from './en/fleet.js';
import { enFormat } from './en/format.js';
import { enFuelModule } from './en/fuelModule.js';
import { enGeofences } from './en/geofences.js';
import { enJournal } from './en/journal.js';
import { enKpi } from './en/kpi.js';
import { enMaintenance } from './en/maintenance.js';
import { enNav } from './en/nav.js';
import { enOauth } from './en/oauth.js';
import { enPages } from './en/pages.js';
import { enRecalculation } from './en/recalculation.js';
import { enRecords } from './en/records.js';
import { enRecordTables } from './en/recordTables.js';
import { enReplay } from './en/replay.js';
import { enReports } from './en/reports.js';
import { enSensorCapture } from './en/sensorCapture.js';
import { enSensorStats } from './en/sensorStats.js';
import { enSettings } from './en/settings.js';
import { enTripDetection } from './en/tripDetection.js';
import { enTrips } from './en/trips.js';
import { enUnitProps } from './en/unitProps.js';
import { enUnitSensors } from './en/unitSensors.js';
import { enValidation } from './en/validation.js';
import { enVehiclePage } from './en/vehiclePage.js';
import { enVehicles } from './en/vehicles.js';
import type { Translations } from './ru.js';

/**
 * English UI strings.
 *
 * Typed as `Translations`, so a key added to the Russian file that is missing
 * here fails type-check instead of silently falling back at runtime. Shared
 * vocabulary and navigation live in `en/nav.ts`, `en/kpi.ts` and
 * `en/common.ts`, mirroring the Russian files key for key.
 */
export const en: Translations = {
  ...enCustomFields,
  ...enSettings,
  ...enDrivers,
  ...enEvents,
  ...enPages,
  ...enRecords,
  ...enRecordTables,
  ...enReplay,
  ...enReports,
  ...enTrips,
  ...enFleet,
  ...enGeofences,
  ...enJournal,
  ...enVehicles,
  ...enUnitProps,
  ...enUnitSensors,
  ...enSensorStats,
  ...enSensorCapture,
  ...enDrilldown,
  ...enFuelModule,
  ...enRecalculation,
  ...enTripDetection,
  ...enVehiclePage,
  ...enAdmin,
  ...enApiKeys,
  ...enCommands,
  ...enMaintenance,
  ...enOauth,
  ...enValidation,
  ...enFormat,
  ...enNav,
  ...enKpi,
  ...enCommon,
  ...enAuth,
};
