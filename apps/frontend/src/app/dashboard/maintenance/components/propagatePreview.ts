/**
 * Which plans an edit would move, before it moves them.
 *
 * Mirrors the backend rule (`SHARED_FIELDS` in `templates.ts`): a plan that
 * still follows the template takes the patched fields; a plan whose field
 * was hand-tuned afterwards keeps its tuned value. The dialog shows this so
 * "propagate" is a previewed choice, not a blind checkbox.
 */

const TEMPLATE_SHARED_FIELDS = [
  'name',
  'notes',
  'intervalKm',
  'intervalHours',
  'intervalDays',
  'leadKm',
  'leadHours',
  'leadDays',
  'isEnabled',
] as const;

export type TemplateSharedField = (typeof TEMPLATE_SHARED_FIELDS)[number];

export interface TemplateLike {
  id: string;
  name: string;
  notes: string | null;
  intervalKm: number | null;
  intervalHours: number | null;
  intervalDays: number | null;
  leadKm: number | null;
  leadHours: number | null;
  leadDays: number | null;
  isEnabled: boolean;
}

export interface DerivedPlanLike extends Record<TemplateSharedField, unknown> {
  id: string;
  sourceTemplateId: string | null;
}

export interface PropagatePreview {
  planId: string;
  /** Fields this plan would take. Empty means the plan keeps everything. */
  fields: TemplateSharedField[];
}

export function previewPropagate(
  templateId: string,
  before: TemplateLike,
  patch: Partial<Record<TemplateSharedField, unknown>>,
  plans: DerivedPlanLike[]
): PropagatePreview[] {
  const changed = (Object.entries(patch) as [TemplateSharedField, unknown][]).filter(([field]) =>
    TEMPLATE_SHARED_FIELDS.includes(field)
  );
  const preview: PropagatePreview[] = [];
  for (const plan of plans) {
    if (plan.sourceTemplateId !== templateId) continue;
    const fields = changed
      .filter(([field]) => plan[field] === before[field])
      .map(([field]) => field);
    if (fields.length > 0) preview.push({ planId: plan.id, fields });
  }
  return preview;
}
