/**
 * OpenAPI `operationId`, `summary` and `description` of each geofence route,
 * spread into the route's `schema`. Kept here so the route files stay short.
 *
 * Reading is open to the organization; the router's `requireManagerForWrites`
 * hook makes every POST/PATCH/DELETE here, `check-point` included, MANAGER-only.
 */
const MANAGER = 'Requires MANAGER role or above.';
const SCOPE =
  'Users restricted to some vehicles only see org-wide zones and zones of their groups or vehicles.';

export const geofenceDocs = {
  list: {
    operationId: 'listGeofences',
    summary: 'List geofences',
    description: `Lists the organization's geofences (zones), A-Z by name, with optional search, category, group and active filters. Paginated (default 50, max 100); polygon geometry is omitted unless \`includeGeometry=true\`. ${SCOPE}`,
  },
  get: {
    operationId: 'getGeofence',
    summary: 'Get a geofence',
    description:
      'Returns one geofence with its geometry, alert and schedule settings, group and assigned vehicles. Responds 404 if it does not exist or is not visible to the caller.',
  },
  create: {
    operationId: 'createGeofence',
    summary: 'Create a geofence',
    description: `Creates a polygon or circle geofence and optionally assigns it to vehicles. A POLYGON needs \`geometry\`; a CIRCLE needs \`centerLat\`, \`centerLon\` and \`radius\`. Takes effect for event detection immediately. ${MANAGER}`,
  },
  update: {
    operationId: 'updateGeofence',
    summary: 'Update a geofence',
    description: `Changes the fields sent of a geofence; sending \`vehicleIds\` replaces its assigned vehicles. Takes effect for event detection immediately. Responds 404 if the geofence is not visible to the caller. ${MANAGER}`,
  },
  delete: {
    operationId: 'deleteGeofence',
    summary: 'Delete a geofence',
    description: `Permanently deletes a geofence (hard delete) and stops event detection for it. Returns 204 with no body; responds 404 if it is not visible to the caller. ${MANAGER}`,
  },
  checkPoint: {
    operationId: 'checkGeofencePoint',
    summary: 'Find geofences containing a point',
    description: `Returns the active geofences that contain a latitude/longitude, optionally only those that apply to one vehicle. Read-only despite using POST. ${MANAGER}`,
  },
  events: {
    operationId: 'listGeofenceEvents',
    summary: 'List events of a geofence',
    description:
      'Lists enter, exit, dwell and speeding events recorded for one geofence, newest first. Paginated (default 50, max 100); filter by vehicle, event type and time range. Only includes vehicles the caller can access.',
  },
  visits: {
    operationId: 'listGeofenceVisits',
    summary: 'List visits to a geofence',
    description:
      'Builds a visit report for one geofence by pairing ENTER and EXIT events per vehicle: entry and exit time, position and duration in minutes (null while still inside). `from` and `to` are required; the response flags `limited` when more than `limit` events matched. Only includes vehicles the caller can access.',
  },
  listGroups: {
    operationId: 'listGeofenceGroups',
    summary: 'List geofence groups',
    description:
      'Lists the active geofence groups of the organization, A-Z by name, with the number of geofences in each. Not paginated.',
  },
  createGroup: {
    operationId: 'createGeofenceGroup',
    summary: 'Create a geofence group',
    description: `Creates a named group used to organize geofences and to scope access. Responds 409 if the name is taken. ${MANAGER}`,
  },
  updateGroup: {
    operationId: 'updateGeofenceGroup',
    summary: 'Update a geofence group',
    description: `Changes the name, description or color of a geofence group; only the fields sent change. Responds 404 if the group does not exist and 409 if the new name is taken. ${MANAGER}`,
  },
  deleteGroup: {
    operationId: 'deleteGeofenceGroup',
    summary: 'Delete a geofence group',
    description: `Permanently deletes an empty geofence group. Returns 204 with no body; responds 409 while the group still contains geofences (move or delete them first) and 404 if it does not exist. ${MANAGER}`,
  },
};
