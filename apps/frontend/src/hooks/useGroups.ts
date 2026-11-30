import { useQuery } from '@tanstack/react-query';
import {
  createGroup,
  deleteGroup,
  type GroupsQueryParams,
  getGroup,
  getGroups,
  getGroupsTree,
  updateGroup,
} from '@/lib/api';
import { createCrudHooks } from './createCrudHooks';
import { makeCrudKeys } from './queryKeys';

// Query keys factory
const groupKeys = {
  ...makeCrudKeys<GroupsQueryParams>('groups'),
  tree: () => ['groups', 'tree'] as const,
};

const groupsCrud = createCrudHooks({
  keys: groupKeys,
  listFn: getGroups,
  detailFn: getGroup,
  createFn: createGroup,
  updateFn: updateGroup,
  deleteFn: deleteGroup,
  listOptions: { staleTime: 60 * 1000 },
  detailOptions: { staleTime: 30 * 1000 },
  invalidate: {
    onCreate: [groupKeys.lists(), groupKeys.tree()],
    onUpdate: (id) => [groupKeys.lists(), groupKeys.detail(id), groupKeys.tree()],
    onDelete: [groupKeys.lists(), groupKeys.tree()],
  },
});

/**
 * Hook to fetch paginated groups list
 */
export function useGroups(params: GroupsQueryParams = {}) {
  return groupsCrud.useList(params);
}

/**
 * Hook to fetch groups as hierarchical tree
 */
export function useGroupsTree() {
  return useQuery({
    queryKey: groupKeys.tree(),
    queryFn: getGroupsTree,
    staleTime: 60 * 1000,
  });
}

/**
 * Hook to fetch single group with vehicles
 */
export function useGroup(id: string | undefined) {
  return groupsCrud.useDetail(id);
}

/**
 * Hook to create a group
 */
export function useCreateGroup() {
  return groupsCrud.useCreate();
}

/**
 * Hook to update a group
 */
export function useUpdateGroup() {
  return groupsCrud.useUpdate();
}

/**
 * Hook to delete a group
 */
export function useDeleteGroup() {
  return groupsCrud.useDelete();
}
