import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';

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
  format?: string;
  summary?: any;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  isPendingApproval?: boolean;
  proposal?: WriteProposal;
  proposalType?: string;
  resolvedNames?: Record<string, string>;
  ambiguousNames?: string[];
  cragGrade?: number;
  notFoundInEvidence?: boolean;
  ragContextUsed?: boolean;
  ragContext?: string[];
  ragGrade?: 'CORRECT' | 'AMBIGUOUS' | 'INCORRECT' | null;
}

export function useAgentChat(caseId: string) {
  const [threadId, setThreadId] = useState<string>(() => crypto.randomUUID());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);

  const chatMutation = useMutation({
    mutationFn: async ({ question, file }: { question: string, file?: File | null }) => {
      const formData = new FormData();
      formData.append('caseId', caseId);
      formData.append('question', question);
      formData.append('threadId', threadId);
      if (file) {
        formData.append('file', file);
      }
      
      const res = await fetch('/api/nl-query/chat', {
        method: 'POST',
        body: formData,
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
            resolvedNames: data.data.pendingApproval.resolvedNames,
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
            ragContextUsed: data.data.ragContextUsed,
            ragContext: data.data.ragContext,
            ragGrade: data.data.ragGrade,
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

  const sendMessage = useCallback((content: string, file?: File | null) => {
    if (isAwaitingApproval) return;
    
    let displayContent = content;
    if (file) {
      const isImg = file.type.startsWith('image/');
      let typeLabel = 'unknown';
      if (isImg) typeLabel = 'image';
      else if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
         // simple heuristic for UI preview label
         typeLabel = file.name.toLowerCase().includes('transaction') ? 'transaction-style CSV' : 'CDR-style CSV';
      }
      displayContent = content + '\n\n[attached: ' + file.name + ' (' + typeLabel + ')]';
    }
    
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'user', content: displayContent }]);
    chatMutation.mutate({ question: content, file });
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
