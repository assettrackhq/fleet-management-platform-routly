/**
 * Standard React Query key factory for CRUD resources.
 *
 * Produces the key object shape hand-rolled across the resource hooks:
 *
 * ```
 * all      -> ['scope']
 * lists()  -> ['scope', 'list']
 * list(p)  -> ['scope', 'list', p]
 * details()-> ['scope', 'detail']
 * detail(i)-> ['scope', 'detail', i]
 * ```
 *
 * The returned key arrays are byte-for-byte identical to the previous
 * hand-written factories, so existing React Query cache entries keep matching.
 *
 * @typeParam ListParams - type of the filter/params object keyed by `list`
 * @typeParam Id - type of the identifier keyed by `detail`
 */
export function makeCrudKeys<ListParams = unknown, Id = string>(scope: string) {
  const all = [scope] as const;
  const lists = () => [...all, 'list'] as const;
  const details = () => [...all, 'detail'] as const;

  return {
    all,
    lists,
    list: (params: ListParams) => [...lists(), params] as const,
    details,
    detail: (id: Id) => [...details(), id] as const,
  };
}
