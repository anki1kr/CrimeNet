'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Network } from 'lucide-react';

interface CaseRow {
  id: string;
  firNumber?: string | null;
  firYear?: number | null;
}
interface CasePage {
  data: CaseRow[];
  total: number;
}

export default function GraphPickerPage() {
  const router = useRouter();

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['graph-picker', 'cases'],
    queryFn: async (): Promise<CasePage> => {
      const res = (await apiClient.GET('/api/cases', {
        params: { query: { pageSize: 100 } },
        headers: INLINE_ERRORS,
      })) as { data?: { data?: CasePage }; error?: { message?: string } };
      if (res.error) throw new Error(res.error.message ?? 'The request failed.');
      const page = res.data?.data;
      if (!page || !Array.isArray(page.data)) throw new Error('The server sent an unexpected response.');
      return page;
    },
    retry: false,
  });

  return (
    <div className="flex h-[calc(100vh-theme(spacing.16))] flex-col items-center justify-center gap-6 p-4 md:p-8">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <Network className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Choose a case</h2>
        <p className="text-muted-foreground">The link chart shows the calls, money and people of one case.</p>

        <div className="mt-4 w-full">
          {isPending ? (
            <p role="status">Loading your cases...</p>
          ) : error ? (
            <div role="alert" className="space-y-2">
              <p className="text-destructive">Could not load your cases: {error.message}</p>
              <button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => void refetch()}>
                Try again
              </button>
            </div>
          ) : data.data.length === 0 ? (
            <p>You have no cases to open.</p>
          ) : (
            <>
              <Select onValueChange={(value) => router.push(`/cases/${String(value)}/graph`)}>
                <SelectTrigger className="w-full" aria-label="Case">
                  <SelectValue placeholder="Choose a case..." />
                </SelectTrigger>
                <SelectContent>
                  {data.data.map((row) => (
                    <SelectItem key={row.id} value={row.id}>
                      {row.firNumber ? `${row.firNumber}${row.firYear ? `/${row.firYear}` : ''}` : row.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {data.total > data.data.length && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Showing {data.data.length} of {data.total} cases. Open the others from the Cases page.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
