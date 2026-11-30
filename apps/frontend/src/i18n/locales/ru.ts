import { ruAdmin } from './ru/admin.js';
import { ruApiKeys } from './ru/apiKeys.js';
import { ruAuth } from './ru/auth.js';
import { ruCommands } from './ru/commands.js';
import { ruCommon } from './ru/common.js';
import { ruCustomFields } from './ru/customFields.js';
import { ruDrilldown } from './ru/drilldown.js';
import { ruDrivers } from './ru/drivers.js';
import { ruEvents } from './ru/events.js';
import { ruFleet } from './ru/fleet.js';
import { ruFormat } from './ru/format.js';
import { ruFuelModule } from './ru/fuelModule.js';
import { ruGeofences } from './ru/geofences.js';
import { ruJournal } from './ru/journal.js';
import { ruKpi } from './ru/kpi.js';
import { ruMaintenance } from './ru/maintenance.js';
import { ruNav } from './ru/nav.js';
import { ruOauth } from './ru/oauth.js';
import { ruPages } from './ru/pages.js';
import { ruRecalculation } from './ru/recalculation.js';
import { ruRecords } from './ru/records.js';
import { ruRecordTables } from './ru/recordTables.js';
import { ruReplay } from './ru/replay.js';
import { ruReports } from './ru/reports.js';
import { ruSensorCapture } from './ru/sensorCapture.js';
import { ruSensorStats } from './ru/sensorStats.js';
import { ruSettings } from './ru/settings.js';
import { ruTripDetection } from './ru/tripDetection.js';
import { ruTrips } from './ru/trips.js';
import { ruUnitProps } from './ru/unitProps.js';
import { ruUnitSensors } from './ru/unitSensors.js';
import { ruValidation } from './ru/validation.js';
import { ruVehiclePage } from './ru/vehiclePage.js';
import { ruVehicles } from './ru/vehicles.js';
/**
 * Русские строки интерфейса.
 *
 * Ключи сгруппированы по тому, что видит клиент, а не по внутренней структуре:
 * `nav.*` — навигация, `kpi.*` — сводка на карте, `common.*` — общие действия.
 * Общая лексика и навигация живут в `ru/nav.ts`, `ru/kpi.ts` и `ru/common.ts`,
 * а не в этом файле: здесь был монолит, в котором правка одной строки терялась
 * среди трёх сотен.
 */
export const ru = {
  ...ruCustomFields,
  ...ruSettings,
  ...ruDrivers,
  ...ruEvents,
  ...ruPages,
  ...ruRecords,
  ...ruRecordTables,
  ...ruReplay,
  ...ruReports,
  ...ruTrips,
  ...ruFleet,
  ...ruGeofences,
  ...ruJournal,
  ...ruVehicles,
  ...ruUnitProps,
  ...ruUnitSensors,
  ...ruSensorStats,
  ...ruSensorCapture,
  ...ruDrilldown,
  ...ruFuelModule,
  ...ruRecalculation,
  ...ruTripDetection,
  ...ruVehiclePage,
  ...ruAdmin,
  ...ruApiKeys,
  ...ruCommands,
  ...ruMaintenance,
  ...ruOauth,
  ...ruValidation,
  ...ruFormat,
  ...ruNav,
  ...ruKpi,
  ...ruCommon,
  ...ruAuth,
} as const;

/**
 * Same key structure, but leaf values widened from literals to `string`.
 * Without this, `as const` would force every other locale to repeat the
 * Russian text verbatim to satisfy the type.
 */
type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };

export type Translations = WidenLeaves<typeof ru>;
