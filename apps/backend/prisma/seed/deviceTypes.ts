import type { PrismaClient } from '@prisma/client';

/** Reference catalogue formerly installed by the device-type migration. Existing edits survive. */
export async function seedDeviceTypes(prisma: PrismaClient): Promise<void> {
  await prisma.deviceType.createMany({
    skipDuplicates: true,
    data: [
      {
        id: '09aeabe7-6e02-59be-afcd-a64eaef46441',
        vendor: 'Teltonika',
        model: 'FMB/FMC/FMM series',
        protocol: 'teltonika',
      },
      {
        id: 'f4003649-3dfe-5257-bd9c-841ad0066a17',
        vendor: 'Queclink',
        model: 'GL/GV series',
        protocol: 'queclink',
      },
      {
        id: 'cb30eb04-98f6-5b99-a190-8de239c5b096',
        vendor: 'Concox',
        model: 'GT/JV/AT series',
        protocol: 'concox',
      },
      {
        id: 'd103871e-3e22-5d8b-96a9-9e9bb0947fff',
        vendor: 'Ruptela',
        model: 'FM-Pro4/FM-Eco4 series',
        protocol: 'ruptela',
      },
      {
        id: '87c1f088-4ca0-5038-b1de-fe5c62c0da16',
        vendor: 'Custom',
        model: 'Other tracker',
        protocol: 'custom',
      },
    ],
  });
}
