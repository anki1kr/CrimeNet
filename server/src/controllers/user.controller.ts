/**
 * Accounts that already exist. Invitations live in invited-user.controller.ts.
 * Permission (userManagement) is checked in the route file.
 */
import type { Request, Response } from 'express';
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { parsePagination } from '../validations/pagination.validation.js';
import { sessionUser } from '../auth/session-user.js';
import { logAuditAction } from '../audit/audit.service.js';

export async function getUsers(req: Request, res: Response): Promise<void> {
  const { page, pageSize } = parsePagination(req.query);
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        twoFactorEnabled: true,
        policeStation: { select: { name: true } },
        _count: { select: { sessions: { where: { expiresAt: { gt: new Date() } } } } },
      },
    }),
    prisma.user.count(),
  ]);
  const data = rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    stationName: row.policeStation?.name ?? null,
    suspended: row.banned,
    twoStepOn: row.twoFactorEnabled ?? false,
    openSessions: row._count.sessions,
  }));
  AppResponse.ok(res, 'Accounts fetched.', { data, total, page, pageSize });
}

/** The account named in the path, refusing the caller's own when the change would lock them out. */
async function target(req: Request, ownAccountMessage?: string) {
  const id = req.params.id as string;
  if (ownAccountMessage && id === sessionUser(req).id) throw AppError.badRequest(400, ownAccountMessage);
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!user) throw AppError.notFound(404, 'No such account.');
  return user;
}

async function record(req: Request, action: 'USER_BAN' | 'USER_UPDATE', userId: string, change: string) {
  await logAuditAction({
    userId: sessionUser(req).id,
    action,
    resourceType: 'user',
    resourceId: userId,
    metadata: { change },
  });
}

export async function suspendUser(req: Request, res: Response): Promise<void> {
  const user = await target(req, 'You cannot suspend your own account.');
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { banned: true } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await record(req, 'USER_BAN', user.id, 'suspended');
  AppResponse.ok(res, 'Account suspended and signed out.', null);
}

export async function restoreUser(req: Request, res: Response): Promise<void> {
  const user = await target(req);
  await prisma.user.update({
    where: { id: user.id },
    data: { banned: false, banReason: null, banExpires: null },
  });
  await record(req, 'USER_UPDATE', user.id, 'restored');
  AppResponse.ok(res, 'Account restored.', null);
}

export async function endUserSessions(req: Request, res: Response): Promise<void> {
  const user = await target(req, 'Use Sign out to end your own session.');
  const { count } = await prisma.session.deleteMany({ where: { userId: user.id } });
  await record(req, 'USER_UPDATE', user.id, 'sessions ended');
  AppResponse.ok(res, 'Signed out everywhere.', { ended: count });
}
