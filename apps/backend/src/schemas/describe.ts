import type { z } from 'zod';

/**
 * The same object schema with `.describe()` text on chosen fields.
 *
 * For schemas that come from somewhere the descriptions do not belong —
 * `@routly/shared`, the common pagination factory — so a route can document
 * its query or body without editing the shared definition. Parsing is
 * unchanged: only metadata is added, so the result can also be the schema the
 * handler parses.
 */
export function describeFields<Shape extends z.ZodRawShape>(
  schema: z.ZodObject<Shape>,
  descriptions: { [Key in keyof Shape]?: string }
): z.ZodObject<Shape> {
  const described: Record<string, z.ZodType> = {};
  for (const [key, text] of Object.entries(descriptions)) {
    const field = schema.shape[key] as z.ZodType | undefined;
    if (field && typeof text === 'string') described[key] = field.describe(text);
  }
  return schema.extend(described) as unknown as z.ZodObject<Shape>;
}

/** `page` and `limit` as every paginated list documents them. */
export function pageDescriptions(defaultLimit: number, maxLimit: number) {
  return {
    page: '1-based page number. Defaults to 1.',
    limit: `Page size, 1 to ${maxLimit}. Defaults to ${defaultLimit}.`,
  };
}

/**
 * `schema` with the descriptions `source` carries on the fields they share.
 * `patchOf` rebuilds every field as optional and drops the text, so a PATCH
 * body would otherwise be documented bare beside its described POST twin.
 */
export function describeLike<Shape extends z.ZodRawShape>(
  schema: z.ZodObject<Shape>,
  source: z.ZodObject<z.ZodRawShape>
): z.ZodObject<Shape> {
  const descriptions: Record<string, string> = {};
  for (const [key, field] of Object.entries(source.shape)) {
    const text = (field as z.ZodType).description;
    if (text && key in schema.shape) descriptions[key] = text;
  }
  return describeFields(schema, descriptions as { [Key in keyof Shape]?: string });
}
