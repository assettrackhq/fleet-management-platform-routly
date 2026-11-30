import type { components, paths } from '@routly/sdk';
import { request, sdk } from './client';
import { createCrudApi } from './createCrudApi';

export type GroupListResponse =
  paths['/v1/groups']['get']['responses'][200]['content']['application/json'];
export type GroupResponse = GroupListResponse['data'][number];
export type GroupDetailResponse =
  paths['/v1/groups/{id}']['get']['responses'][200]['content']['application/json'];
export type GroupsTreeResponse =
  paths['/v1/groups/tree']['get']['responses'][200]['content']['application/json'];
export type GroupTreeNode = components['schemas']['GroupTreeNode'];

export type GroupsQueryParams = NonNullable<paths['/v1/groups']['get']['parameters']['query']>;

export type GroupInput = paths['/v1/groups']['post']['requestBody']['content']['application/json'];

const groupsApi = createCrudApi<
  GroupListResponse,
  GroupDetailResponse,
  GroupInput,
  Partial<GroupInput>,
  GroupsQueryParams,
  GroupResponse
>({ basePath: '/v1/groups' });

/**
 * Get paginated list of groups
 */
export function getGroups(params: GroupsQueryParams = {}): Promise<GroupListResponse> {
  return groupsApi.list(params);
}

/**
 * Get groups as hierarchical tree
 */
export function getGroupsTree(): Promise<GroupsTreeResponse> {
  return request(sdk.GET('/v1/groups/tree'));
}

/**
 * Get single group by ID with vehicles
 */
export function getGroup(id: string): Promise<GroupDetailResponse> {
  return groupsApi.get(id);
}

/**
 * Create a new group
 */
export function createGroup(data: GroupInput): Promise<GroupResponse> {
  return groupsApi.create(data);
}

/**
 * Update a group
 */
export function updateGroup(id: string, data: Partial<GroupInput>): Promise<GroupResponse> {
  return groupsApi.update(id, data);
}

/**
 * Delete a group (must be empty)
 */
export function deleteGroup(id: string): Promise<void> {
  return groupsApi.remove(id);
}
