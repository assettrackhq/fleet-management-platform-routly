import { z } from 'zod';

export const CustomFieldEntitySchema = z.enum(['VEHICLE']);
export const CustomFieldTypeSchema = z.enum(['TEXT', 'NUMBER', 'SELECT', 'DATE']);
const mutableFields = {
  label: z.string().trim().min(1).max(100),
  required: z.boolean(),
  options: z.array(z.string().min(1).max(100)).min(1).max(100).nullable(),
  position: z.number().int().min(0),
};

export function validCustomFieldOptions(
  definition: { type: string; options?: string[] | null },
  ctx: z.RefinementCtx
) {
  const options = definition.options;
  if (definition.type === 'SELECT' ? !options?.length : options != null) {
    ctx.addIssue({ code: 'custom', path: ['options'], message: 'customFields.validation.options' });
  }
  if (options && new Set(options).size !== options.length) {
    ctx.addIssue({ code: 'custom', path: ['options'], message: 'customFields.validation.unique' });
  }
}

export const CreateCustomFieldSchema = z
  .strictObject({
    entity: CustomFieldEntitySchema.default('VEHICLE'),
    key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
    type: CustomFieldTypeSchema,
    ...mutableFields,
    required: mutableFields.required.default(false),
    options: mutableFields.options.default(null),
    position: mutableFields.position.default(0),
  })
  .superRefine(validCustomFieldOptions);

// Strictness deliberately refuses immutable key/type rather than discarding them.
export const UpdateCustomFieldSchema = z.strictObject(mutableFields).partial();
export const CustomFieldDefinitionSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  entity: CustomFieldEntitySchema,
  key: z.string(),
  type: CustomFieldTypeSchema,
  ...mutableFields,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CustomFieldDefinition = z.infer<typeof CustomFieldDefinitionSchema>;
export type CreateCustomField = z.input<typeof CreateCustomFieldSchema>;
export type UpdateCustomField = z.infer<typeof UpdateCustomFieldSchema>;
export const CustomFieldValuesSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null()])
);
export type CustomFieldValues = z.infer<typeof CustomFieldValuesSchema>;

type ValueDefinition = Pick<CustomFieldDefinition, 'key' | 'type' | 'required' | 'options'>;

/** A full replacement: null/absence clears; unknown keys always fail, even null. */
export function buildCustomFieldsSchema(definitions: readonly ValueDefinition[]) {
  const shape: Record<string, z.ZodType> = Object.create(null);
  for (const def of definitions) {
    let value: z.ZodType;
    switch (def.type) {
      case 'TEXT':
        value = z
          .string({ error: 'customFields.validation.text' })
          .max(500, 'customFields.validation.text');
        break;
      case 'NUMBER':
        value = z
          .number({ error: 'customFields.validation.number' })
          .finite('customFields.validation.number');
        break;
      case 'SELECT':
        value = z
          .string({ error: 'customFields.validation.choice' })
          .refine((v) => def.options?.includes(v), 'customFields.validation.choice');
        break;
      case 'DATE':
        value = z.iso.date({ error: 'customFields.validation.date' });
        break;
    }
    shape[def.key] = value.nullish().superRefine((v, ctx) => {
      if (def.required && (v == null || v === '')) {
        ctx.addIssue({ code: 'custom', message: 'customFields.validation.required' });
      }
    });
  }
  return z
    .record(z.string(), z.unknown())
    .superRefine((values, ctx) => {
      for (const key of Object.keys(values)) {
        if (!Object.hasOwn(shape, key)) {
          ctx.addIssue({ code: 'custom', path: [key], message: 'customFields.validation.unknown' });
        }
      }
      for (const [key, schema] of Object.entries(shape)) {
        const result = schema.safeParse(values[key]);
        if (!result.success) {
          for (const issue of result.error.issues)
            ctx.addIssue({ ...issue, path: [key, ...issue.path] });
        }
      }
    })
    .transform(
      (values) =>
        Object.fromEntries(Object.entries(values).filter(([, v]) => v != null)) as CustomFieldValues
    );
}
