import type { z } from 'zod';

type WithoutDefault<T> =
  T extends z.ZodDefault<infer Inner>
    ? WithoutDefault<Inner>
    : T extends z.ZodPrefault<infer Inner>
      ? WithoutDefault<Inner>
      : T extends z.ZodOptional<infer Inner>
        ? WithoutDefault<Inner>
        : T;

type PatchShape<Shape extends z.ZodRawShape> = {
  [Key in keyof Shape]: z.ZodOptional<WithoutDefault<Shape[Key]>>;
};

function withoutDefault(schema: z.ZodType): z.ZodType {
  const def = schema._zod.def as { type: string; innerType?: z.ZodType };
  if (
    (def.type === 'default' || def.type === 'prefault' || def.type === 'optional') &&
    def.innerType
  ) {
    return withoutDefault(def.innerType);
  }
  if (def.type === 'nullable' && def.innerType) return withoutDefault(def.innerType).nullable();
  return schema;
}

/**
 * The PATCH body for a create schema: every field optional, and no defaults.
 *
 * `create.partial()` is not that. Zod 4 still applies a field's default when
 * the key is absent, so a PATCH that sends only `{ name }` came back from the
 * parse carrying every default of the create schema — renaming a geofence
 * reset its colour, category and alerts; renaming a KPI card put it back at
 * position 0; changing an expense's amount made it USD; editing an alert rule
 * switched it back on. A field the client did not send is a field it did not
 * change, so here it parses as absent.
 */
export function patchOf<Shape extends z.ZodRawShape>(
  schema: z.ZodObject<Shape>
): z.ZodObject<PatchShape<Shape>> {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    shape[key] = withoutDefault(field as z.ZodType).optional();
  }
  // `extend` keeps the object's own handling of unknown keys.
  return schema.extend(shape) as unknown as z.ZodObject<PatchShape<Shape>>;
}
