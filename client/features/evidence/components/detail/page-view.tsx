'use client';

import { useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { usePageImage } from '../../api/file';

/** Shows the file as the server draws it: a picture carrying the viewer's name, never the file itself. */
export function PageView({ fileId, title, paged, startAt = 1 }: { fileId: string; title: string; paged: boolean; startAt?: number }) {
  const view = usePageImage(fileId);
  const image = view.data?.image;
  const url = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const page = view.data?.page ?? startAt;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={view.isPending} onClick={() => view.mutate(page)}>
          {view.isPending ? 'Opening...' : url ? 'Reload page' : startAt > 1 ? `View page ${startAt}` : 'View file'}
        </Button>
        {paged && url && (
          <>
            <Button size="sm" variant="outline" disabled={view.isPending || page <= 1} onClick={() => view.mutate(page - 1)}>Previous page</Button>
            <Button size="sm" variant="outline" disabled={view.isPending} onClick={() => view.mutate(page + 1)}>Next page</Button>
            <span className="text-sm text-muted-foreground">Page {page}</span>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Every view is recorded and the picture carries your name.</p>
      {view.error && <p role="alert" className="text-sm text-destructive">{view.error.message}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob made in the browser */}
      {url && <img src={url} alt={`Page ${page} of ${title}`} className="w-full rounded-md border bg-white" />}
    </div>
  );
}
