'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCan } from '@/lib/hooks/use-can';
import { EvidenceTab } from './tabs/evidence-tab';
import { PeopleTab } from './tabs/people-tab';
import { GraphTab } from './tabs/graph-tab';
import { ReviewTab } from './tabs/review-tab';
import { FacesTab } from './tabs/faces-tab';
import { CaseOverview } from './overview/case-overview';
import { UnifiedTimeline } from '@/features/timeline/components/unified-timeline';

export function CaseWorkspaceTabs({ caseId }: { caseId: string }) {
  const canReadEvidence = useCan('evidence', 'read', caseId);
  const canReadPeople = useCan('person', 'read', caseId);
  const canReadGraph = useCan('graph', 'read', caseId);
  const canReadEntityResolution = useCan('entityResolution', 'read', caseId);
  const canDecideFaces = useCan('face', 'decide', caseId);

  return (
    <Tabs defaultValue="overview" className="w-full flex flex-col">
      <TabsList className="w-full justify-start overflow-x-auto overflow-y-hidden shrink-0 bg-muted/50 rounded-none border-b h-12 px-4 gap-2">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="timeline">Timeline</TabsTrigger>
        {canReadEvidence && <TabsTrigger value="evidence">Evidence</TabsTrigger>}
        {canReadPeople && <TabsTrigger value="people">People</TabsTrigger>}
        {canReadGraph && <TabsTrigger value="graph">Graph</TabsTrigger>}
        {canDecideFaces && <TabsTrigger value="faces">Faces</TabsTrigger>}
        {canReadEntityResolution && <TabsTrigger value="review">Review</TabsTrigger>}
      </TabsList>
      
      <div className="pt-4">
        <TabsContent value="overview" className="m-0">
          <CaseOverview caseId={caseId} />
        </TabsContent>

        <TabsContent value="timeline" className="m-0">
          <UnifiedTimeline caseId={caseId} />
        </TabsContent>

        {canReadEvidence && (
          <TabsContent value="evidence" className="m-0">
            <EvidenceTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadPeople && (
          <TabsContent value="people" className="m-0">
             <PeopleTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadGraph && (
          <TabsContent value="graph" className="m-0">
             <GraphTab caseId={caseId} />
          </TabsContent>
        )}
        
        {canDecideFaces && (
          <TabsContent value="faces" className="m-0">
            <FacesTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadEntityResolution && (
          <TabsContent value="review" className="m-0">
            <ReviewTab caseId={caseId} />
          </TabsContent>
        )}
      </div>
    </Tabs>
  );
}
