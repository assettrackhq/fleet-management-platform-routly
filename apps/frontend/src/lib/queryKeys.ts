import type { FleetLiveParams } from './api/fleet';

/**
 * React Query keys for resources that no single hook file owns: they are read
 * by a hook, invalidated from another hook and sometimes touched by `lib/` or a
 * component. Resources with one owner keep their factory beside their hooks
 * (`vehicleKeys`, `tripKeys`, ...); nothing builds a key array by hand.
 */

export const fleetLiveKeys = {
  all: ['fleet', 'live'] as const,
  list: (params: FleetLiveParams) => [...fleetLiveKeys.all, params] as const,
};

export const recordTimelineKeys = {
  all: ['record-timeline'] as const,
  forRecord: (type: string, id: string) => [...recordTimelineKeys.all, type, id] as const,
  list: (type: string, id: string | undefined, kind?: string) =>
    [...recordTimelineKeys.all, type, id, kind ?? 'all'] as const,
  eventType: () => [...recordTimelineKeys.all, 'event-type'] as const,
};

export const recordNeighbourKeys = {
  list: (type: string, id: string, list: string | undefined) =>
    ['record-neighbours', type, id, list] as const,
};

export const reportTemplateKeys = {
  all: ['report-templates'] as const,
  detail: (id: string) => [...reportTemplateKeys.all, id] as const,
};

export const reportRunKeys = {
  all: ['report-runs'] as const,
  detail: (id: string | null) => [...reportRunKeys.all, id] as const,
  latests: () => [...reportRunKeys.all, 'latest'] as const,
  latest: (templateId: string) => [...reportRunKeys.latests(), templateId] as const,
};

export const moduleKeys = {
  all: ['settings', 'modules'] as const,
};

export const customFieldKeys = {
  all: ['custom-fields'] as const,
  vehicle: () => [...customFieldKeys.all, 'VEHICLE'] as const,
};

export const driverAssignmentKeys = {
  all: ['driver-assignments'] as const,
  list: <Params>(params: Params) => [...driverAssignmentKeys.all, params] as const,
};

export const activityDetailKeys = {
  detail: (id: string | undefined) => ['activities', 'detail', id] as const,
};

export const eventDetailKeys = {
  detail: (id: string | undefined) => ['events', 'detail', id] as const,
};

export const journalKeys = {
  all: ['events', 'journal'] as const,
  list: <Query>(query: Query) => [...journalKeys.all, query] as const,
};

export const accumulatorKeys = {
  forVehicle: (vehicleId: string) => ['accumulators', vehicleId] as const,
};

export const apiHealthKeys = { all: ['api-health'] as const };

export const authProviderKeys = { all: ['auth', 'providers'] as const };

export const oauthKeys = {
  publicClient: (clientId: string | null) => ['oauth', 'public-client', clientId] as const,
};

export const kpiKeys = {
  card: (...parts: unknown[]) => ['kpi-card', ...parts] as const,
  builder: (list: 'vehicles' | 'groups' | 'drivers') => ['kpi-builder', list] as const,
};

export const allVehiclesKeys = {
  list: <Params>(params: Params) => ['vehicles', 'all', params] as const,
};
