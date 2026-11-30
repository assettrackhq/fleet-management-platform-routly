import type { paths } from '@routly/sdk';

// API Response types. Derived from the SDK wherever the SDK response carries
// everything the screens read; kept hand-written (with a NOTE) where it does
// not, so the screens keep compiling unchanged.

export type OrganizationsResponse =
  paths['/v1/admin/organizations']['get']['responses'][200]['content']['application/json'];

export type Organization = OrganizationsResponse['data'][number];

export type Pagination = OrganizationsResponse['pagination'];
