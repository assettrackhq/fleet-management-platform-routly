export async function setupCustomFields() {
  const { buildApp } = await import('../../../app.js');
  const app = await buildApp({ logger: false });
  await app.ready();
  const prisma = app.prisma;
  const orgId = (
    await prisma.organization.create({
      data: { name: 'Custom fields', slug: `custom-${Date.now()}` },
    })
  ).id;
  const otherOrgId = (
    await prisma.organization.create({
      data: { name: 'Other', slug: `custom-other-${Date.now()}` },
    })
  ).id;
  const userId = (
    await prisma.user.create({
      data: {
        email: `${orgId}@integration.com`,
        name: 'Manager',
        role: 'MANAGER',
        organizationId: orgId,
      },
    })
  ).id;

  return { app, prisma, orgId, otherOrgId, userId };
}
