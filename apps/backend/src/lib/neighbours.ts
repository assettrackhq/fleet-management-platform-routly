import { z } from 'zod';

/**
 * Where one record sits in a filtered, ordered list: the ids either side of
 * it and its place. What a full page's previous/next needs, answered by the
 * server so it works past the loaded page and in a window opened on its own.
 */
export const recordNeighboursSchema = z.looseObject({
  previousId: z.string().nullable().describe('The record before this one, or null at the start.'),
  nextId: z.string().nullable().describe('The record after this one, or null at the end.'),
  position: z
    .number()
    .int()
    .nullable()
    .describe('1-based place of this record in the list, or null when the filters leave it out.'),
  total: z.number().int().describe('Records in the filtered list.'),
});

export type RecordNeighbours = z.infer<typeof recordNeighboursSchema>;

/** The neighbours of `id` in an ordered id list. */
export function neighboursIn(ids: readonly string[], id: string): RecordNeighbours {
  const index = ids.indexOf(id);
  if (index < 0) return { previousId: null, nextId: null, position: null, total: ids.length };
  return {
    previousId: ids[index - 1] ?? null,
    nextId: ids[index + 1] ?? null,
    position: index + 1,
    total: ids.length,
  };
}
