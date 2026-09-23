'use client';

import { NetworkView } from '@/components/graph/network-view';

export function GraphTab({ caseId }: { caseId: string }) {
  return (
    <div className="flex-1 min-h-[500px]">
      <NetworkView caseId={caseId} />
    </div>
  );
}
