import { describe, it, expect, mock, spyOn } from 'bun:test';
import { handleNlQuery } from './nl-query.controller.js';
import * as rbac from '../auth/rbac.policy.js';

describe('handleNlQuery', () => {
    it('rejects crossCase request if user does not have crossCaseSearch permission', async () => {
        const req = {
            body: { caseId: 'case-1', question: 'test', crossCase: true },
            session: { user: { id: 'user-1', role: 'INSPECTOR' } }
        } as any;
        const res = {} as any;
        
        spyOn(rbac, 'hasAccess').mockReturnValue(false);

        let error: any;
        try {
            await handleNlQuery(req, res);
        } catch (e) {
            error = e;
        }

        expect(error).toBeDefined();
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain('You do not have permission to execute cross-case searches');
    });

    it('allows crossCase request if user has crossCaseSearch permission', async () => {
        const req = {
            body: { caseId: 'case-1', question: 'test', crossCase: true },
            session: { user: { id: 'admin-1', role: 'ADMIN' } },
            ip: '127.0.0.1'
        } as any;
        
        const res = {
            status: mock().mockReturnThis(),
            json: mock()
        } as any;
        
        spyOn(rbac, 'hasAccess').mockReturnValue(true);
        // Mock executeNlQuery to avoid running the actual LLM
        const cypherGen = await import('../nl-query/cypher-generator.service.js');
        spyOn(cypherGen, 'executeNlQuery').mockResolvedValue({
            cypher: 'MATCH (n) RETURN n',
            results: [],
            ragContext: [],
            mode: 'llm'
        });
        const auditService = await import('../audit/audit.service.js');
        spyOn(auditService, 'logAuditAction').mockResolvedValue(undefined);

        await handleNlQuery(req, res);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(cypherGen.executeNlQuery).toHaveBeenCalledWith('case-1', 'test', true);
    });
});
