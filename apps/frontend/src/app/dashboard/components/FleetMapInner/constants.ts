// The default camera is the app's, not this map's.
export { DEFAULT_CENTER } from '@/components/map/constants';
export const SOURCE_ID = 'vehicles';
export const CLUSTER_LAYER_ID = 'clusters';
export const CLUSTER_COUNT_LAYER_ID = 'cluster-count';
export const UNCLUSTERED_LAYER_ID = 'unclustered-point';
/** Ring drawn under the selected vehicle so it reads at a glance. */
export const SELECTED_LAYER_ID = 'selected-point';
export const LABEL_LAYER_ID = 'vehicle-label';
/** The count badge on a marker whose unit is in more than one state. */
export const STATE_COUNT_LAYER_ID = 'vehicle-state-count';
export const STATE_COUNT_TEXT_LAYER_ID = 'vehicle-state-count-text';
/** Below this, names overlap into an unreadable smear, so they stay hidden. */
export const LABEL_MIN_ZOOM = 10;

export { hasCoords } from '@/components/map/hasCoords';
export { VEHICLE_STATUS_COLORS as statusColors } from '@/lib/vehicleStatusColors';
