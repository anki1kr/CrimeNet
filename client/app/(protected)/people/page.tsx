'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { useCan } from '@/lib/hooks/use-can';
import { MaskedField } from '@/components/sensitive/masked-field';

export default function PeoplePage() {
  const [search, setSearch] = useState('');
  
  const canReadPerson = useCan('person', 'read');

  const { data, isLoading } = useQuery({
    queryKey: ['people', search],
    queryFn: async () => {
      const res = await apiClient.GET('/api/persons', {
        params: { query: { q: search, page: '1' } }
      }) as any;
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: canReadPerson
  });

  const people = (data as any)?.data || [];

  if (!canReadPerson) {
    return <div className="p-8 text-destructive">You do not have permission to view people.</div>;
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">People</h1>
        <p className="text-muted-foreground">Search and view profiles of individuals across cases.</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search by name, phone, or ID..." 
          className="pl-8" 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          <p className="text-muted-foreground">Searching...</p>
        ) : people.length === 0 ? (
          <p className="text-muted-foreground">No people found.</p>
        ) : (
          people.map((p: any) => (
            <div key={p.id} className="border rounded-lg p-6 bg-card space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg">
                    <MaskedField 
                      value={p.fullName || 'Unknown'} 
                      isMasked={p.fullName === '[REDACTED]'} 
                      personId={p.id} 
                      field="fullName" 
                    />
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    <MaskedField 
                      value={p.primaryPhone || 'No phone'} 
                      isMasked={p.primaryPhone === '[REDACTED]'} 
                      personId={p.id} 
                      field="primaryPhone" 
                    />
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="font-medium">Aliases</p>
                  <p className="text-muted-foreground">{p.aliases?.join(', ') || 'None'}</p>
                </div>
                <div>
                  <p className="font-medium">Identifiers</p>
                  <p className="text-muted-foreground">{p.nationalId ? 'National ID present' : 'None'}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
