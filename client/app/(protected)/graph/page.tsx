'use client';

import { useState } from 'react';
import { NetworkView } from '@/components/graph/network-view';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Suspense } from 'react';

function GraphPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const caseId = searchParams.get('caseId');

  const { data: casesData } = useQuery({
    queryKey: ['cases'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/cases') as any;
      if (res.error) throw res.error;
      return res.data;
    }
  });

  const cases = (casesData as any)?.data || [];

  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] gap-4 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Graph Analysis</h2>
          <p className="text-muted-foreground">
            Explore entity relationships, network centrality, communities, and predicted links.
          </p>
        </div>
        
        <div className="w-[300px]">
          <Select 
            value={caseId || undefined} 
            onValueChange={(val) => {
              const params = new URLSearchParams(searchParams.toString());
              params.set('caseId', val as string);
              router.push(`${pathname}?${params.toString()}`);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a case" />
            </SelectTrigger>
            <SelectContent>
              {cases.map((c: any) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.firNumber || c.id}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      
      <div className="flex-1 w-full min-h-[500px] border rounded-lg overflow-hidden bg-card">
        {caseId ? (
          <NetworkView caseId={caseId as string} />
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            Please select a case to view its graph.
          </div>
        )}
      </div>
    </div>
  );
}

export default function GraphPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <GraphPageContent />
    </Suspense>
  );
}
