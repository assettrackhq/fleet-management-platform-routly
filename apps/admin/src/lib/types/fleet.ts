import type { paths } from '@routly/sdk';

export type FleetHealth =
  paths['/v1/admin/fleet-health']['get']['responses'][200]['content']['application/json'];
