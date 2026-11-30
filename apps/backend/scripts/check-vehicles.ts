import { createScriptPrismaClient } from '../prisma/client.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../src/services/devices/identity.js';

const prisma = createScriptPrismaClient();

async function check() {
  const vehicles = await prisma.vehicle
    .findMany({
      select: { id: true, name: true, ...currentDeviceOf(deviceIdentitySelect.select) },
      orderBy: { name: 'asc' },
    })
    .then((rows) => rows.map(withDeviceIdentity));

  const withIdent = vehicles.filter((v) => v.ident !== null);
  const withoutIdent = vehicles.filter((v) => v.ident === null);

  console.log('Total vehicles:', vehicles.length);
  console.log('With ident:', withIdent.length);
  console.log('Without ident:', withoutIdent.length);
  console.log('\nFirst 10 vehicles:');
  vehicles.slice(0, 10).forEach((v) => console.log(`  ${v.name} | ident: ${v.ident || 'NULL'}`));
}

check()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
