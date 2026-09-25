'use client';

import Link from 'next/link';
import { Network, ArrowRight } from 'lucide-react';

export function GraphTab({ caseId }: { caseId: string }) {
  return (
    <div className="flex-1 min-h-[500px] flex items-center justify-center border rounded-lg bg-card">
      <div className="flex flex-col items-center max-w-sm text-center gap-4">
        <div className="w-16 h-16 bg-primary/10 flex items-center justify-center rounded-full">
          <Network className="w-8 h-8 text-primary" />
        </div>
        <h3 className="text-xl font-semibold">Knowledge Graph Studio</h3>
        <p className="text-sm text-muted-foreground">
          Graph analysis has moved to a dedicated studio with full-screen capabilities, timeline analysis, and relationship predictions.
        </p>
        <Link 
          href={`/cases/${caseId}/graph`}
          className="mt-2 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
        >
          Open Graph Studio
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
