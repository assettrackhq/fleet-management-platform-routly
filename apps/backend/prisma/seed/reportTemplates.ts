import type { PrismaClient } from '@prisma/client';
import { REPORT_TEMPLATE_CATALOGUE } from '@routly/shared';

/** Install system reference templates without adopting organisation-owned rows. */
export async function seedReportTemplates(prisma: PrismaClient): Promise<void> {
  for (const template of REPORT_TEMPLATE_CATALOGUE) {
    const data = {
      ...template,
      isDefault: true,
      organizationId: null,
      createdById: null,
      config: {
        reportType: template.reportType,
        rowGroupBy: template.rowGroupBy,
        columns: template.columns,
        eventTypes: template.eventTypes,
      },
    };
    await prisma.reportTemplate.upsert({
      where: { id: template.id, organizationId: null },
      create: data,
      update: data,
    });
  }
}
