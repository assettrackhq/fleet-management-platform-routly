// The React Compiler is kept out of this file. It compiles the hooks below as
// if they stood at the top of a module, and a mutation callback that reads
// nothing of the hook's own — `(data) => createFn(data)` — gets hoisted out to
// module scope, where `createFn`, a parameter of the factory, does not exist.
// Every create, update and delete built here threw "createFn is not defined".
'use no memo';

import {
  keepPreviousData,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

type QueryOptions = {
  staleTime?: number;
  refetchInterval?: number;
  enabled?: boolean;
};

type CrudKeys<Params, Id> = {
  lists: () => QueryKey;
  list: (params: Params) => QueryKey;
  details: () => QueryKey;
  detail: (id: Id) => QueryKey;
};

type CrudInvalidation<Id> = {
  onCreate?: QueryKey[];
  onUpdate?: QueryKey[] | ((id: Id) => QueryKey[]);
  onDelete?: QueryKey[];
};

type CrudHooksOptions<
  Params,
  ListResponse,
  Id,
  DetailResponse,
  CreateInput,
  UpdateInput,
  DeleteResponse,
  CreateResult = unknown,
> = {
  keys: CrudKeys<Params, Id>;
  listFn: (params: Params) => Promise<ListResponse>;
  detailFn: (id: Id) => Promise<DetailResponse>;
  createFn: (data: CreateInput) => Promise<CreateResult>;
  updateFn: (id: Id, data: UpdateInput) => Promise<unknown>;
  deleteFn: (id: Id) => Promise<DeleteResponse>;
  listOptions?: QueryOptions;
  detailOptions?: QueryOptions;
  invalidate?: CrudInvalidation<Id>;
};

function invalidateQueries(client: ReturnType<typeof useQueryClient>, keys: QueryKey[]) {
  for (const key of keys) {
    client.invalidateQueries({ queryKey: key });
  }
}

export function createCrudHooks<
  Params,
  ListResponse,
  Id,
  DetailResponse,
  CreateInput,
  UpdateInput,
  DeleteResponse = unknown,
  CreateResult = unknown,
>(
  options: CrudHooksOptions<
    Params,
    ListResponse,
    Id,
    DetailResponse,
    CreateInput,
    UpdateInput,
    DeleteResponse,
    CreateResult
  >
) {
  const {
    keys,
    listFn,
    detailFn,
    createFn,
    updateFn,
    deleteFn,
    listOptions,
    detailOptions,
    invalidate,
  } = options;

  const useList = (params: Params, overrides?: QueryOptions) => {
    return useQuery({
      queryKey: keys.list(params),
      queryFn: () => listFn(params),
      placeholderData: keepPreviousData, // Keep showing previous data while fetching new
      ...listOptions,
      ...overrides,
    });
  };

  const useDetail = (id: Id | undefined, overrides?: QueryOptions) => {
    const hasId = id !== undefined && id !== null;
    const enabled = hasId && (overrides?.enabled ?? true);
    const queryKey = hasId ? keys.detail(id as Id) : [...keys.details(), 'missing'];

    return useQuery({
      queryKey,
      queryFn: () => detailFn(id as Id),
      ...detailOptions,
      ...overrides,
      enabled,
    });
  };

  const useCreate = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (data: CreateInput) => createFn(data),
      onSuccess: () => {
        const base = invalidate?.onCreate ?? [keys.lists()];
        invalidateQueries(queryClient, base);
      },
    });
  };

  const useUpdate = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, data }: { id: Id; data: UpdateInput }) => updateFn(id, data),
      onSuccess: (_, variables) => {
        const onUpdate = invalidate?.onUpdate;
        const keysToInvalidate =
          typeof onUpdate === 'function' ? onUpdate(variables.id) : (onUpdate ?? [keys.lists()]);
        invalidateQueries(queryClient, keysToInvalidate);
      },
    });
  };

  const useDelete = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (id: Id) => deleteFn(id),
      onSuccess: () => {
        const base = invalidate?.onDelete ?? [keys.lists()];
        invalidateQueries(queryClient, base);
      },
    });
  };

  return {
    useList,
    useDetail,
    useCreate,
    useUpdate,
    useDelete,
  };
}
