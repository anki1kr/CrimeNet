'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCan } from '@/lib/hooks/use-can';
import { EvidenceTab } from './tabs/evidence-tab';
import { PeopleTab } from './tabs/people-tab';
import { GraphTab } from './tabs/graph-tab';
import { ReviewTab } from './tabs/review-tab';
import { FacesTab } from './tabs/faces-tab';
// We would import others here, stubbing for now to satisfy requirements

import { CaseOverview } from './overview/case-overview';
import { UnifiedTimeline } from '@/features/timeline/components/unified-timeline';

export function CaseWorkspaceTabs({ caseId }: { caseId: string }) {
  const canReadEvidence = useCan('evidence', 'read', caseId);
  const canReadPeople = useCan('person', 'read', caseId);
  const canReadGraph = useCan('graph', 'read', caseId);
  const canReadEntityResolution = useCan('entityResolution', 'read', caseId);
  const canDecideFaces = useCan('face', 'decide', caseId);

  return (
    <Tabs defaultValue="overview" className="w-full h-full flex flex-col">
      <TabsList className="w-full justify-start overflow-x-auto overflow-y-hidden shrink-0 bg-muted/50 rounded-none border-b h-12 px-4 gap-2">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="timeline">Timeline</TabsTrigger>
        {canReadEvidence && <TabsTrigger value="evidence">Evidence</TabsTrigger>}
        {canReadPeople && <TabsTrigger value="people">People</TabsTrigger>}
        {canReadGraph && <TabsTrigger value="graph">Graph</TabsTrigger>}
        {canDecideFaces && <TabsTrigger value="faces">Faces</TabsTrigger>}
        {canReadEntityResolution && <TabsTrigger value="review">Review</TabsTrigger>}
      </TabsList>
      
      <div className="flex-1 overflow-y-auto bg-card rounded-b-lg border border-t-0 p-4">
        <TabsContent value="overview" className="h-full m-0 data-[state=active]:flex flex-col">
          <CaseOverview caseId={caseId} />
        </TabsContent>

        <TabsContent value="timeline" className="h-full m-0 data-[state=active]:flex flex-col">
          <UnifiedTimeline caseId={caseId} />
        </TabsContent>

        {canReadEvidence && (
          <TabsContent value="evidence" className="h-full m-0 data-[state=active]:flex flex-col">
            <EvidenceTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadPeople && (
          <TabsContent value="people" className="h-full m-0 data-[state=active]:flex flex-col">
             <PeopleTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadGraph && (
          <TabsContent value="graph" className="h-full m-0 data-[state=active]:flex flex-col">
             <GraphTab caseId={caseId} />
          </TabsContent>
        )}
        
        {canDecideFaces && (
          <TabsContent value="faces" className="h-full m-0 data-[state=active]:flex flex-col">
            <FacesTab caseId={caseId} />
          </TabsContent>
        )}

        {canReadEntityResolution && (
          <TabsContent value="review" className="h-full m-0 data-[state=active]:flex flex-col">
            <ReviewTab caseId={caseId} />
          </TabsContent>
        )}
      </div>
    </Tabs>
  );
}
