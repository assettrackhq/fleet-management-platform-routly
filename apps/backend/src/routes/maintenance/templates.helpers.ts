import type { Prisma } from '@prisma/client';
import type { SharedPatch } from '../../services/maintenance/templateFollowers.js';
import type { TEMPLATE_INCLUDE } from '../../services/maintenance/templateStore.js';
import { HOUR, KM } from './plans.helpers.js';
import type { templateBody, templatePatchBody } from './schemas.js';

type TemplateInput = ReturnType<typeof templateBody.parse>;
type TemplatePatch = ReturnType<typeof templatePatchBody.parse>;

/** km and hours in, metres and seconds out; `undefined` leaves a field alone. */
export function templateStorage(body: TemplateInput | TemplatePatch): SharedPatch {
  const scale = (value: number | null | undefined, factor: number) =>
    value === undefined ? undefined : value === null ? null : Math.round(value * factor);
  const stored: SharedPatch = {
    name: body.name,
    notes: body.notes,
    intervalMeters: scale(body.intervalKm, KM),
    intervalSeconds: scale(body.intervalHours, HOUR),
    intervalDays: body.intervalDays,
    leadMeters: scale(body.leadKm, KM),
    leadSeconds: scale(body.leadHours, HOUR),
    leadDays: body.leadDays,
    isEnabled: body.isEnabled,
  };
  return Object.fromEntries(
    Object.entries(stored).filter(([, value]) => value !== undefined)
  ) as SharedPatch;
}

export function presentTemplate(
  row: Prisma.MaintenancePlanTemplateGetPayload<{ include: typeof TEMPLATE_INCLUDE }>
) {
  return {
    id: row.id,
    groupId: row.groupId,
    group: row.Group ?? null,
    name: row.name,
    notes: row.notes,
    intervalKm: row.intervalMeters === null ? null : row.intervalMeters / KM,
    intervalHours: row.intervalSeconds === null ? null : row.intervalSeconds / HOUR,
    intervalDays: row.intervalDays,
    leadKm: row.leadMeters === null ? null : row.leadMeters / KM,
    leadHours: row.leadSeconds === null ? null : row.leadSeconds / HOUR,
    leadDays: row.leadDays,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
