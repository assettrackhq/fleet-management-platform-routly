import type { Prisma, PrismaClient } from '@prisma/client';

export const includeOwner = { createdBy: { select: { name: true, email: true } } } as const;

/** An organisation sees its own templates and the system defaults. */
export const visibleTemplates = (organizationId: string): Prisma.ReportTemplateWhereInput => ({
  OR: [{ organizationId }, { organizationId: null, isDefault: true }],
});

export function listVisibleTemplates(
  prisma: PrismaClient,
  organizationId: string,
  reportType: Prisma.EnumReportTypeFilter['equals']
) {
  return prisma.reportTemplate.findMany({
    where: { ...visibleTemplates(organizationId), reportType },
    include: includeOwner,
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  });
}

export async function readOrganizationTimeZone(prisma: PrismaClient, organizationId: string) {
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { timezone: true },
  });
  return organization.timezone;
}

export function findVisibleTemplate(prisma: PrismaClient, id: string, organizationId: string) {
  return prisma.reportTemplate.findFirst({
    where: { id, ...visibleTemplates(organizationId) },
    include: includeOwner,
  });
}

export function insertTemplate(
  prisma: PrismaClient,
  data: Prisma.ReportTemplateUncheckedCreateInput
) {
  return prisma.reportTemplate.create({ data, include: includeOwner });
}

export function saveTemplate(
  prisma: PrismaClient,
  id: string,
  organizationId: string,
  data: Prisma.ReportTemplateUncheckedUpdateInput
) {
  return prisma.reportTemplate.update({
    where: { id, organizationId },
    data,
    include: includeOwner,
  });
}

export async function removeTemplate(prisma: PrismaClient, id: string, organizationId: string) {
  await prisma.reportTemplate.delete({ where: { id, organizationId } });
}
