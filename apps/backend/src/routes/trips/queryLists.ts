import { TripType } from '@prisma/client';
import { z } from 'zod';

/**
 * A comma-separated query list, validated member by member.
 *
 * The members are parsed rather than cast to their type:
 * `?tripTypes=BUSINESS,garbage` would otherwise reach Postgres as an invalid
 * enum member and answer 500. Parsing each one here makes an unknown value a
 * 400, and the parameter still documents as a string.
 */
export function commaSeparatedList<Member extends z.ZodType>(member: Member) {
  return z.string().transform((value, ctx) => {
    const out: z.output<Member>[] = [];
    for (const part of value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)) {
      const parsed = member.safeParse(part);
      if (parsed.success) out.push(parsed.data);
      else ctx.addIssue({ code: 'custom', message: `Unknown value: ${part}` });
    }
    return out;
  });
}

export const cuidList = commaSeparatedList(z.string().uuid());
export const tripTypeList = commaSeparatedList(z.nativeEnum(TripType));
/** Plain identifiers, such as column keys; the route decides which it knows. */
export const keyList = commaSeparatedList(z.string().regex(/^[A-Za-z]{1,40}$/));
