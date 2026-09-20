import prisma from '../src/lib/db.js';
import { env } from '../src/env.js';

async function bootstrap() {
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.toLowerCase().trim();
  if (!email) {
    console.log('No BOOTSTRAP_ADMIN_EMAIL set. Skipping bootstrap.');
    return;
  }

  const existing = await prisma.invitedUser.findUnique({
    where: { email },
  });

  if (existing) {
    console.log(`Admin invite for ${email} already exists.`);
    return;
  }

  let systemUser = await prisma.user.findUnique({ where: { email: 'system@crimenet.local' } });
  if (!systemUser) {
    systemUser = await prisma.user.create({
      data: {
        name: 'System Bootstrap',
        email: 'system@crimenet.local',
        role: 'ADMIN',
      }
    });
  }

  await prisma.invitedUser.create({
    data: {
      email,
      role: 'ADMIN',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      invitedById: systemUser.id,
    },
  });

  console.log(`Created bootstrap admin invite for ${email}.`);
}

bootstrap()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
