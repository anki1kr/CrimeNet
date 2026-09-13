import { NetworkView } from '@/components/graph/network-view';
import { getSession } from '@/features/auth/lib/auth-server';

export default async function GraphPage() {
  await getSession(); // Verify server session

  // Hardcoded caseId for demonstration purposes, matching how map/page.tsx or others were set up.
  // In a real app, this would come from a URL param like /graph/[caseId]
  const MOCK_CASE_ID = "cm0y12xyz0000abc123456789"; 

  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] gap-4 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Graph Analysis</h2>
          <p className="text-muted-foreground">
            Explore entity relationships, network centrality, communities, and predicted links.
          </p>
        </div>
      </div>
      
      <div className="flex-1 w-full min-h-[500px]">
        <NetworkView caseId={MOCK_CASE_ID} />
      </div>
    </div>
  );
}
