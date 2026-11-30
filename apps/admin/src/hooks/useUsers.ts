import { useQuery } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { UserRole, UsersResponse } from '@/lib/types';

interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  organizationId?: string;
  role?: UserRole;
  isActive?: boolean;
}

export function useUsers(params: ListParams = {}) {
  return useQuery({
    queryKey: ['users', params],
    queryFn: () =>
      // Cast: the screens read the hand-written `User` (see lib/types).
      request(
        sdk.GET('/v1/admin/users', {
          params: {
            query: {
              page: params.page === undefined ? undefined : String(params.page),
              limit: params.limit === undefined ? undefined : String(params.limit),
              search: params.search,
              organizationId: params.organizationId,
              role: params.role,
              isActive:
                params.isActive === undefined
                  ? undefined
                  : params.isActive
                    ? ('true' as const)
                    : ('false' as const),
            },
          },
        })
      ) as unknown as Promise<UsersResponse>,
  });
}
