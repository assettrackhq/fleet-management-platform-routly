import type { paths } from '@routly/sdk';

export type Partner =
  paths['/v1/admin/partners']['get']['responses'][200]['content']['application/json']['data'][number];

export type PartnerDetail =
  paths['/v1/admin/partners/{id}']['get']['responses'][200]['content']['application/json'];

export type PartnerChannel =
  paths['/v1/admin/partners/{id}/channels']['get']['responses'][200]['content']['application/json']['data'][number];

/** A device in a partner's pool. Allocated when `vehicleId` is set. */
export type PoolDevice =
  paths['/v1/admin/partners/{id}/devices']['get']['responses'][200]['content']['application/json']['data'][number];

export type SyncResult =
  paths['/v1/admin/partners/{id}/sync']['post']['responses'][200]['content']['application/json'];

export type CredentialTestResult =
  paths['/v1/admin/partners/{id}/credential/test']['post']['responses'][200]['content']['application/json'];
