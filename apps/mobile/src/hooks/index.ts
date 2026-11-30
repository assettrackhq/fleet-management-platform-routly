// Auth hooks
export { useCurrentUser, useUpdatePreferences, useUserPreferences } from './useAuth';
// Event hooks
export {
  eventKeys,
  useMarkAllAsRead,
  useMarkAsRead,
  useNotifications,
  useUnreadCount,
  useVehicleEvents,
} from './useEvents';
// Trip hooks
export { tripKeys, useTrip, useTrips, useUpdateTrip } from './useTrips';
// Vehicle hooks
export { useVehicle, useVehicleTodayTrack } from './useVehicles';

// Notification hooks

export { useDriver } from './useDrivers';
export { useDrivingSummary } from './useDriving';
export { byFor, type Ranking, useDrivingRankingRows } from './useDrivingRanking';
export { useEcoDrivers, useEcoFleet, useEcoVehicles } from './useEco';
export { useFleetFilters } from './useFleetFilters';
export { useFuelEvents, useFuelOverview, useFuelTimeseries } from './useFuel';
export {
  useGeofence,
  useGeofenceEvents,
  useGeofences,
  useGeofenceVisits,
} from './useGeofences';
export { type SaveOutcome, useLogWork } from './useLogWork';
export {
  useCompletePlan,
  useDeleteRecord,
  useMaintenanceCosts,
  useMaintenanceRecords,
  useMaintenanceSummary,
  useVehicleAccumulators,
  useVehiclePlans,
} from './useMaintenance';
export { usePeriodOptions } from './usePeriodOptions';
export { useGenerateReport, useReportTemplates } from './useReports';
export { useTimeline } from './useTimeline';
export { useUnitFormatters } from './useUnits';
export { useUserLocation } from './useUserLocation';
