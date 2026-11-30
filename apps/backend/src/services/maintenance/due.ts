// The rule itself is in `scripts/lib/maintenanceDue.ts`: the deploy-time backfill
// needs it inside the production image, which ships `scripts/` and no `src/`.
export type {
  DueLeg,
  PlanSchedule,
  PlanStanding,
  VehicleReadings,
} from '../../../scripts/lib/maintenanceDue.js';
export { standingOf } from '../../../scripts/lib/maintenanceDue.js';
