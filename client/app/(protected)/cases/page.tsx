'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { useSession } from '@/features/auth/lib/auth-client';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export default function CasesPage() {
  const { data: session } = useSession();
  const { data, isLoading, error } = useQuery({
    queryKey: ['cases'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/cases') as any;
      if (res.error) throw res.error;
      return res.data;
    }
  });

  if (isLoading) return <div className="p-8">Loading cases...</div>;
  if (error) return <div className="p-8 text-destructive">Failed to load cases</div>;

  const casesData = (data as any)?.data || [];

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cases</h1>
        <p className="text-muted-foreground">
          View and manage investigation cases across the network.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {casesData.map((c: any) => {
          const isOwnStation = (session?.user as any)?.policeStationId === c.policeStationId;

          return (
            <Link 
              key={c.id} 
              href={`/cases/${c.id}`}
              className={`block border rounded-lg p-5 transition-shadow hover:shadow-md ${
                isOwnStation ? 'border-primary/50 bg-primary/5' : 'bg-card'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold truncate pr-2">{c.firNumber || c.id}</h3>
                {isOwnStation && (
                  <Badge variant="default" className="shrink-0 text-[10px]">
                    Your Station
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                {c.narrative || 'No description provided.'}
              </p>
              
              <div className="flex items-center gap-2 mt-auto">
                <Badge variant="outline" className="text-xs">{c.status}</Badge>
                {c.classification && (
                  <Badge variant="secondary" className="text-xs">{c.classification}</Badge>
                )}
                {c.offenseType && (
                  <Badge variant="secondary" className="text-xs">{c.offenseType}</Badge>
                )}
              </div>
            </Link>
          );
        })}
        {casesData.length === 0 && (
          <div className="col-span-full p-8 text-center border rounded-lg border-dashed text-muted-foreground">
            No cases found in the system.
          </div>
        )}
      </div>
    </div>
  );
}
