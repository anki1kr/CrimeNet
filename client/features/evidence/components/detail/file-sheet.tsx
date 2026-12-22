'use client';

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useEvidenceDetail } from '../../api/file';
import { CustodyPanel } from '../integrity/custody-panel';
import { Integrity, ReadDetails, Steps } from './file-facts';
import { PageView } from './page-view';

const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
export const VIEWABLE = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/tiff', 'text/plain', 'text/csv', 'application/json'];
/** Kinds the server draws as more than one page. */
export const PAGED = ['application/pdf', 'text/plain', 'text/csv', 'application/json'];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2 border-t pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function FileBody({ fileId, page }: { fileId: string; page?: number }) {
  const detail = useEvidenceDetail(fileId);
  if (detail.isPending) return <p role="status" className="p-4">Loading the file...</p>;
  if (detail.error) return <p role="alert" className="p-4 text-destructive">{detail.error.message}</p>;
  const { evidence, entities } = detail.data;
  const type = evidence.detectedMimeType ?? '';

  return (
    <div className="space-y-4 overflow-y-auto px-4 pb-6">
      {VIEWABLE.includes(type) ? (
        <PageView fileId={fileId} title={evidence.originalFileName} paged={PAGED.includes(type)} startAt={page} />
      ) : (
        <p className="text-sm text-muted-foreground">This kind of file has no page view.</p>
      )}
      <Section title="Integrity">
        <Integrity fileId={fileId} />
      </Section>
      {/* A grant to view one file carries no fingerprint, so there is no history to draw. */}
      {evidence.sha256Hash && (
        <Section title="Chain of custody">
          <CustodyPanel evidence={evidence} />
        </Section>
      )}
      <Section title="Picked out of the file">
        <ReadDetails entities={entities} />
      </Section>
      <Section title="What was done with it">
        <Steps fileId={fileId} />
      </Section>
    </div>
  );
}

/** One evidence file: its page, whether it is unchanged, and what was read from it. */
export function FileSheet({ file, page, onClose }: { file: { id: string; title: string; uploadedAt: string } | null; page?: number; onClose: () => void }) {
  return (
    <Sheet open={file !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full data-[side=right]:sm:max-w-2xl">
        {file && (
          <>
            <SheetHeader>
              <SheetTitle className="break-all">{file.title}</SheetTitle>
              <SheetDescription>Added {when.format(new Date(file.uploadedAt))}</SheetDescription>
            </SheetHeader>
            <FileBody key={`${file.id}:${page}`} fileId={file.id} page={page} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
