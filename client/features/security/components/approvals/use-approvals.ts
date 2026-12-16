import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  decideItem,
  fetchBreakGlass,
  fetchInbox,
  fetchMyGrants,
  reviewBreakGlass,
  revokeGrant,
  type BreakGlassVerdict,
} from '../../api/approvals';
import { shortId } from './format';
import type { AccessRequestData, ItemDecisionInput } from './types';

export interface Feedback {
  kind: 'success' | 'error';
  text: string;
}

const INBOX_KEY = ['access-requests-inbox'];
const GRANTS_KEY = ['access-grants-active'];
const BREAK_GLASS_KEY = ['break-glass-reviews'];

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Request failed');

export function useApprovals() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isDeciding, setIsDeciding] = useState(false);

  const inbox = useQuery({ queryKey: INBOX_KEY, queryFn: fetchInbox });
  const grants = useQuery({ queryKey: GRANTS_KEY, queryFn: fetchMyGrants });
  const breakGlass = useQuery({ queryKey: BREAK_GLASS_KEY, queryFn: fetchBreakGlass });

  // Success notices fade; errors stay until the next action.
  useEffect(() => {
    if (feedback?.kind !== 'success') return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  /** One call per item. Stops at the first refusal. Resolves true only if all were accepted. */
  const decide = async (
    request: AccessRequestData,
    decisions: Record<string, ItemDecisionInput>,
  ): Promise<boolean> => {
    const entries = Object.entries(decisions);
    if (entries.length === 0) return false;

    setFeedback(null);
    setIsDeciding(true);
    let done = 0;
    let result: Feedback;
    try {
      for (const [itemId, { decision, reason }] of entries) {
        await decideItem(request.id, itemId, decision, reason);
        done += 1;
      }
      result = {
        kind: 'success',
        text: `Access request #${shortId(request.id)}: decision recorded for ${done} item(s).`,
      };
    } catch (error) {
      const partial = done > 0 ? ` (${done} of ${entries.length} item(s) were saved)` : '';
      result = { kind: 'error', text: `${messageOf(error)}${partial}` };
    }
    await queryClient.invalidateQueries({ queryKey: INBOX_KEY });
    setIsDeciding(false);
    setFeedback(result);
    return result.kind === 'success';
  };

  const revoke = async (grantId: string, reason: string): Promise<boolean> => {
    setFeedback(null);
    let result: Feedback;
    try {
      await revokeGrant(grantId, reason);
      result = { kind: 'success', text: `Grant #${shortId(grantId)} revoked.` };
    } catch (error) {
      result = { kind: 'error', text: messageOf(error) };
    }
    await queryClient.invalidateQueries({ queryKey: GRANTS_KEY });
    setFeedback(result);
    return result.kind === 'success';
  };

  const review = async (id: string, verdict: BreakGlassVerdict, reason: string): Promise<boolean> => {
    setFeedback(null);
    let result: Feedback;
    try {
      await reviewBreakGlass(id, verdict, reason);
      result = { kind: 'success', text: `Verdict recorded for emergency access #${shortId(id)}.` };
    } catch (error) {
      result = { kind: 'error', text: messageOf(error) };
    }
    await queryClient.invalidateQueries({ queryKey: BREAK_GLASS_KEY });
    setFeedback(result);
    return result.kind === 'success';
  };

  return {
    inbox,
    grants,
    breakGlass,
    feedback,
    dismissError: () => setFeedback((current) => (current?.kind === 'error' ? null : current)),
    isDeciding,
    decide,
    revoke,
    review,
  };
}
