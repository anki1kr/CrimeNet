import { inngest } from '../client.js';
import prisma from '../../lib/db.js';
import neo4jDriver from '../../graph/neo4j.client.js';
import neo4j from 'neo4j-driver';
import { logger } from '../../utils/logger.js';

export const graphDriftMonitor = inngest.createFunction(
    { 
        id: 'graph-drift-monitor',
        triggers: [{ cron: '0 0 * * *' }] // Daily
    },
    async ({ step }) => {
        const cases = await step.run('fetch-active-cases', async () => {
            return await prisma.case.findMany({
                where: { status: { in: ['OPEN', 'UNDER_INVESTIGATION'] } },
                select: { id: true }
            });
        });

        for (const { id: caseId } of cases) {
            await step.run(`check-drift-${caseId}`, async () => {
                const pgCounts = {
                    person: await prisma.personCase.count({ where: { caseId } }),
                    phone: await prisma.callRecord.findMany({ where: { caseId }, select: { callerPhoneId: true, calleePhoneId: true } }).then(calls => {
                        const set = new Set();
                        calls.forEach(c => { set.add(c.callerPhoneId); set.add(c.calleePhoneId); });
                        return set.size;
                    }),
                    call: await prisma.callRecord.count({ where: { caseId } })
                };

                const session = neo4jDriver.session({ defaultAccessMode: neo4j.session.READ });
                let neo4jCounts;
                try {
                    const res = await session.run(`
                        MATCH (c:Case {id: $caseId})<-[:INVOLVED_IN]-(p:Person)
                        WITH count(p) as personCount
                        MATCH ()-[r:CALLED {caseId: $caseId}]->()
                        WITH personCount, count(r) as callCount
                        MATCH (ph:Phone)-[:CALLED {caseId: $caseId}]-()
                        RETURN personCount, callCount, count(DISTINCT ph) as phoneCount
                    `, { caseId });
                    
                    if (res.records.length > 0) {
                        const r = res.records[0];
                        neo4jCounts = {
                            person: r?.get('personCount').toNumber(),
                            phone: r?.get('phoneCount').toNumber(),
                            call: r?.get('callCount').toNumber()
                        };
                    } else {
                        neo4jCounts = { person: 0, phone: 0, call: 0 };
                    }
                } finally {
                    await session.close();
                }

                if (pgCounts.person !== neo4jCounts.person || 
                    pgCounts.call !== neo4jCounts.call) {
                    logger.error({ caseId, pgCounts, neo4jCounts }, 'Graph drift detected');
                    
                    // Trigger rebuild
                    await prisma.outboxEvent.create({
                        data: {
                            topic: 'graph.project',
                            payload: { caseId }
                        }
                    });
                }
            });
        }
        
        return { checked: cases.length };
    }
);
