import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { OrganizationsResponse } from '@/lib/types';

interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  /** False where the list only feeds a picker that is not on screen. */
  enabled?: boolean;
}

type CreateOrganizationData =
  paths['/v1/admin/organizations']['post']['requestBody']['content']['application/json'];

export function useOrganizations(params: ListParams = {}) {
  const { enabled, ...filters } = params;
  return useQuery({
    queryKey: ['organizations', params],
    queryFn: (): Promise<OrganizationsResponse> =>
      request(
        sdk.GET('/v1/admin/organizations', {
          params: {
            query: {
              page: filters.page === undefined ? undefined : String(filters.page),
              limit: filters.limit === undefined ? undefined : String(filters.limit),
              search: filters.search,
              isActive:
                filters.isActive === undefined
                  ? undefined
                  : filters.isActive
                    ? ('true' as const)
                    : ('false' as const),
            },
          },
        })
      ),
    enabled: enabled ?? true,
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    // The 201 answers the created row without the list's `stats` rollup, so
    // this returns the SDK shape rather than the list's `Organization`.
    mutationFn: (
      data: CreateOrganizationData
    ): Promise<
      paths['/v1/admin/organizations']['post']['responses'][201]['content']['application/json']
    > => request(sdk.POST('/v1/admin/organizations', { body: data })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
    },
  });
}
