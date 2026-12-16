import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

/** Loading, failure and emptiness for one list; the rows only when there are some. */
export function ListState<T>({
  query,
  empty,
  children,
}: {
  query: UseQueryResult<T[]>;
  empty: string;
  children: (rows: T[]) => React.ReactNode;
}) {
  if (query.isPending) return <Skeleton aria-label="Loading" className="h-24 w-full" />;
  if (query.isError) {
    return (
      <div role="alert" className="space-y-2 border-l-2 border-threat pl-3 text-sm">
        <p>Could not load this list: {query.error.message}</p>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }
  if (query.data.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <>{children(query.data)}</>;
}
