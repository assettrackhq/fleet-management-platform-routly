import type { Prisma } from '@prisma/client';
import { describeSchedule, parseSchedule } from '../../services/reports/schedule.js';
import type { includeOwner } from '../../services/reports/templateStore.js';
import type { TemplateAccess } from './templateAccess.js';

export function serializeTemplate(
  row: Prisma.ReportTemplateGetPayload<{ include: typeof includeOwner }>,
  access: TemplateAccess
) {
  const { createdBy, createdById: _ownerId, organizationId: _organizationId, ...data } = row;
  const schedule = parseSchedule(row.schedule);
  return {
    ...data,
    ...access(row),
    owner: createdBy,
    scheduleLabel: schedule ? describeSchedule(schedule) : null,
  };
}
