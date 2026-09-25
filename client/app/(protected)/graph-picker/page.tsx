'use client';

import { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Network } from 'lucide-react';

function GraphPickerContent() {
  const router = useRouter();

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
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] items-center justify-center gap-6 p-4 md:p-8">
      <div className="flex flex-col items-center max-w-md text-center gap-4">
        <div className="w-16 h-16 bg-primary/10 flex items-center justify-center rounded-full">
          <Network className="w-8 h-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Select Case for Graph Analysis</h2>
        <p className="text-muted-foreground">
          The Knowledge Graph requires a specific case context to display relationships, communities, and anomalies.
        </p>
        
        <div className="w-full mt-4">
          <Select 
            onValueChange={(val) => {
              router.push(`/cases/${val}/graph`);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a case to load..." />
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
    </div>
  );
}

export default function GraphPickerPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading case list...</div>}>
      <GraphPickerContent />
    </Suspense>
  );
}
