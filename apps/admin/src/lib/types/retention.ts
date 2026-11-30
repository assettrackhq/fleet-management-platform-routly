import type { paths } from '@routly/sdk';

export type Retention =
  paths['/v1/admin/retention']['get']['responses'][200]['content']['application/json'];
