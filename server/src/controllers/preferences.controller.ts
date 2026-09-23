import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import prisma from '../lib/db.js';
import { z } from 'zod';

export class PreferencesController {
  static async getPreferences(req: Request, res: Response) {
    const userId = (req as any).user!.id;
    const prefs = await prisma.userPreference.findUnique({ where: { userId } });
    return AppResponse.ok(res, 'OK', { preferences: prefs || {} });
  }

  static async updatePreferences(req: Request, res: Response) {
    const userId = (req as any).user!.id;
    const body = z.object({
      outputFormat: z.string().optional(),
      language: z.string().optional(),
      defaultCaseScope: z.string().optional()
    }).parse(req.body);

    const prefs = await prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...body },
      update: body
    });

    return AppResponse.ok(res, 'OK', { preferences: prefs });
  }

  static async listPlaybooks(req: Request, res: Response) {
    const userId = (req as any).user!.id;
    const playbooks = await prisma.savedPlaybook.findMany({ where: { ownerId: userId } });
    return AppResponse.ok(res, 'OK', { playbooks });
  }

  static async createPlaybook(req: Request, res: Response) {
    const userId = (req as any).user!.id;
    const body = z.object({
      name: z.string(),
      steps: z.any()
    }).parse(req.body);

    const playbook = await prisma.savedPlaybook.create({
      data: { ownerId: userId, name: body.name, steps: body.steps }
    });
    return AppResponse.created(res, 'Created', { playbook });
  }
}
