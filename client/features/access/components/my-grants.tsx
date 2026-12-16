import type { UseQueryResult } from '@tanstack/react-query';
import type { AccessGrant } from '../types';
import { at, caseName } from '../words';
import { ConfirmButton } from './confirm-button';
import { ListState } from './list-state';

export function MyGrants({
  query,
  busy,
  onEnd,
}: {
  query: UseQueryResult<AccessGrant[]>;
  busy: boolean;
  onEnd: (id: string) => void;
}) {
  return (
    <ListState query={query} empty="No file from another case is open to you right now.">
      {(grants) => (
        <ul className="divide-y">
          {grants.map((grant) => (
            <li key={grant.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
              <div className="text-sm">
                <p className="font-medium break-all">{grant.fileName ?? 'Whole case'}</p>
                <p className="text-muted-foreground">
                  {grant.originatingCase ? `From ${caseName(grant.originatingCase)}. ` : ''}
                  {grant.level === 'DOWNLOAD' ? 'View and download' : 'View only'} until {at(grant.expiresAt)}.
                </p>
                <p className="text-muted-foreground">
                  Opened {grant.viewCount} of {grant.maxViews} times
                  {grant.level === 'DOWNLOAD' ? `, downloaded ${grant.downloadCount} of ${grant.maxDownloads}` : ''}
                </p>
              </div>
              <ConfirmButton label="Give up access" confirm="End my access" busy={busy} onConfirm={() => onEnd(grant.id)} />
            </li>
          ))}
        </ul>
      )}
    </ListState>
  );
}
