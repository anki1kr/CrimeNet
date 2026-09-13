import prisma from '../src/lib/db.js';

async function main() {
  console.log('Seeding police stations...');
  
  // Upsert to ensure idempotency
  const stations = await Promise.all([
    prisma.policeStation.upsert({
      where: { id: 'station-1' },
      update: {},
      create: { id: 'station-1', name: 'Mumbai Central', code: 'MH-01', district: 'Mumbai', state: 'Maharashtra' }
    }),
    prisma.policeStation.upsert({
      where: { id: 'station-2' },
      update: {},
      create: { id: 'station-2', name: 'Bandra West', code: 'MH-02', district: 'Mumbai', state: 'Maharashtra' }
    }),
  ]);

  console.log('Seeding invited users...');
  
  const emails = [
    { email: 'admin@crimenet.demo', role: 'ADMIN', stationId: null },
    { email: 'auditor@crimenet.demo', role: 'AUDIT_LOGGER', stationId: null },
    { email: 'inspector1@crimenet.demo', role: 'INSPECTOR', stationId: stations[0].id },
    { email: 'inspector2@crimenet.demo', role: 'INSPECTOR', stationId: stations[1].id },
  ];

  for (const u of emails) {
    const existing = await prisma.invitedUser.findFirst({ where: { email: u.email } });
    if (!existing) {
      await prisma.invitedUser.create({
        data: {
          email: u.email,
          role: u.role as any,
          policeStationId: u.stationId,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
        }
      });
    }
  }

  console.log('Done seeding users. (Note: These are invites. Use the Better-Auth flow to finalize sign up).');
}

main().catch(console.error).finally(() => prisma.$disconnect());
