import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { v4 as uuidv4 } from 'uuid'; // need to check if uuid is available, or use crypto.randomUUID

export interface WriteProposal {
  type: string;
  personId?: string;
  evidenceFileId?: string;
  personAId?: string;
  personBId?: string;
  assetId?: string;
  assetType?: string;
  relationshipType?: string;
  reasoning: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  isPendingApproval?: boolean;
  proposal?: WriteProposal;
  proposalType?: string;
}

export function useAgentChat(caseId: string) {
  const [threadId, setThreadId] = useState<string>(() => crypto.randomUUID());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);

  const chatMutation = useMutation({
    mutationFn: async (question: string) => {
      const res = await fetch('/api/nl-query/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId, question, threadId }),
      });
      if (!res.ok) throw new Error('Failed to send message');
      return res.json();
    },
    onSuccess: (data) => {
      if (data.data.pendingApproval) {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: 'agent',
            content: 'I have a proposal that requires your approval.',
            isPendingApproval: true,
            proposal: data.data.pendingApproval.proposal,
            proposalType: data.data.pendingApproval.proposalType,
          },
        ]);
        setIsAwaitingApproval(true);
      } else {
        const resultCount = data.data.results?.length || 0;
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: 'agent',
            content: `Found ${resultCount} result(s). ${data.data.cypher ? `\n\n\`\`\`cypher\n${data.data.cypher}\n\`\`\`` : ''}`,
          },
        ]);
      }
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'agent',
          content: `Error: ${(error as Error).message}`,
        },
      ]);
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (decision: 'approve' | 'reject') => {
      const res = await fetch(`/api/nl-query/chat/${threadId}/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error(`Failed to ${decision} proposal`);
      return res.json();
    },
    onSuccess: (data, decision) => {
      setIsAwaitingApproval(false);
      setMessages((prev) => prev.filter(m => !m.isPendingApproval)); // Remove the approval card
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'agent',
          content: decision === 'approve' ? 'Proposal approved and executed.' : 'Proposal rejected.',
        },
      ]);
    },
  });

  const sendMessage = useCallback((content: string) => {
    if (isAwaitingApproval) return;
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'user', content }]);
    chatMutation.mutate(content);
  }, [chatMutation, isAwaitingApproval]);

  return {
    messages,
    sendMessage,
    isAwaitingApproval,
    isLoading: chatMutation.isPending || resumeMutation.isPending,
    approveProposal: () => resumeMutation.mutate('approve'),
    rejectProposal: () => resumeMutation.mutate('reject'),
  };
}
