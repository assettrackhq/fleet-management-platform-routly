import { z } from 'zod';

/** '' -> null pattern repeated ~12x in vehicle/geofence/driver schemas. */
export const emptyToNull = z.literal('');

export const nullableString = (max?: number) =>
  max
    ? z.string().max(max).optional().nullable().or(emptyToNull)
    : z.string().optional().nullable().or(emptyToNull);

export const nameField = (max = 100) =>
  z
    .string()
    .min(1, 'validation.required')
    .max(max, `validation.maxLength${max}` as never);

/**
 * A bound and what to say when it is crossed. The message is required: the
 * locale tables bake each limit into its key (`speedLimitMax`, `dwellRange`),
 * so there is no generic text that would be right for every bound.
 */
interface NumberBound {
  value: number;
  message: string;
}

export const optionalNumber = (
  opts: { min?: NumberBound; max?: NumberBound; int?: boolean } = {}
) => {
  let s = z.number({ error: 'validation.number' });
  if (opts.int) s = s.int('validation.wholeNumber');
  if (opts.min) s = s.min(opts.min.value, opts.min.message);
  if (opts.max) s = s.max(opts.max.value, opts.max.message);
  return s.optional().nullable();
};
