import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { DefaultMemoryStore } from '../memory/memory-store.js';
import { eraseThread, exportCaseMemory } from '../memory/memory-erasure.service.js';
import { z } from 'zod';


const store = new DefaultMemoryStore();

export class MemoryController {
  static async listThreads(req: Request, res: Response) {
    const { caseId } = req.params;
    const userId = (req as any).user!.id;
    const threads = await store.listThreads(caseId as string, userId);
    return AppResponse.ok(res, 'OK', { threads });
  }

  static async getMessages(req: Request, res: Response) {
    const { id } = req.params;
    const messages = await store.getThreadMessages(id as string);
    return AppResponse.ok(res, 'OK', { messages });
  }

  static async deleteThread(req: Request, res: Response) {
    const { id } = req.params;
    const userId = (req as any).user!.id;
    await eraseThread(id as string, userId);
    return AppResponse.noContent(res);
  }

  static async addFact(req: Request, res: Response) {
    const { caseId } = req.params;
    const userId = (req as any).user!.id;
    
    const FactSchema = z.object({
      kind: z.enum(['FACT', 'HYPOTHESIS', 'DECISION', 'TODO']),
      content: z.string(),
      sourceType: z.enum(['EVIDENCE', 'USER', 'AGENT_INFERENCE']),
      sourceRef: z.any()
    });
    
    const payload = FactSchema.parse(req.body);
    const fact = await store.addFact(caseId as string, userId, payload);
    return AppResponse.created(res, 'Created', { fact });
  }

  static async updateFactStatus(req: Request, res: Response) {
    const { id, action } = req.params; // action = confirm | reject | supersede
    const userId = (req as any).user!.id;
    
    const statusMap: Record<string, any> = {
      confirm: 'CONFIRMED',
      reject: 'REJECTED',
      supersede: 'SUPERSEDED'
    };
    
    const status = statusMap[action as string];
    if (!status) throw new Error('Invalid action');

    await store.updateFactStatus(id as string, userId, status);
    return AppResponse.ok(res, 'OK', { success: true });
  }

  static async getJournal(req: Request, res: Response) {
    const { caseId } = req.params;
    const userId = (req as any).user!.id;
    const journal = await store.searchJournal(caseId as string, '', 100); // just get recent
    return AppResponse.ok(res, 'OK', { journal });
  }
}
