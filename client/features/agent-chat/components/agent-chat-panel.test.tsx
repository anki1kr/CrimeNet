// @ts-nocheck
import { describe, it, expect, mock } from 'bun:test';
import * as React from 'react';
import { renderToString } from 'react-dom/server';

// Mock dependencies
mock.module('@/lib/permissions', () => ({
  hasAccess: () => true
}));

mock.module('@/features/auth/lib/auth-client', () => ({
  useSession: () => ({ data: { user: { role: 'INSPECTOR' } } })
}));

let mockUseAgentChatState: any = {
  messages: [],
  sendMessage: () => {},
  isAwaitingApproval: false,
  isLoading: false,
  approveProposal: () => {},
  rejectProposal: () => {}
};

mock.module('../hooks/use-agent-chat', () => ({
  useAgentChat: () => mockUseAgentChatState
}));

// Mock lucide icons since they might try to use browser APIs or complex SVG
mock.module('lucide-react', () => ({
  AlertCircle: () => <span>Icon</span>,
  CheckCircle: () => <span>Icon</span>,
  XCircle: () => <span>Icon</span>,
  Send: () => <span>Icon</span>
}));

import { AgentChatPanel } from './agent-chat-panel';

describe('AgentChatPanel', () => {
  it('renders normal messages', () => {
    mockUseAgentChatState = {
      ...mockUseAgentChatState,
      messages: [{ id: '1', role: 'user', content: 'Hello' }],
      isAwaitingApproval: false
    };

    const html = renderToString(<AgentChatPanel caseId="case-1" />);
    expect(html).toContain('Hello');
  });

  it('renders pending approval card with resolved names and blocks input', () => {
    mockUseAgentChatState = {
      ...mockUseAgentChatState,
      messages: [
        { 
          id: '1', 
          role: 'agent', 
          isPendingApproval: true, 
          proposalType: 'LinkPersonToEvidence',
          proposal: { type: 'LinkPersonToEvidence', personId: 'p-1', evidenceFileId: 'e-1', reasoning: 'test' },
          resolvedNames: { 'p-1': 'John Doe', 'e-1': 'weapon.jpg' }
        }
      ],
      isAwaitingApproval: true
    };

    const html = renderToString(<AgentChatPanel caseId="case-1" />);
    
    // Check for explicit approval card UI
    expect(html).toContain('Pending Approval');
    expect(html).toContain('Approve');
    expect(html).toContain('Reject');
    expect(html).toContain('Reasoning');
    
    // Check for resolved names instead of just raw IDs
    expect(html).toContain('John Doe');
    expect(html).toContain('weapon.jpg');
    // Raw IDs should still be present in the secondary tooltip/muted text
    expect(html).toContain('p-1');
    expect(html).toContain('e-1');
    
    // Check if input is disabled
    expect(html).toContain('disabled=""');
    expect(html).toContain('Awaiting your approval above...');
  });

  it('renders RAG provenance sources when ragContextUsed is true', () => {
    mockUseAgentChatState = {
      ...mockUseAgentChatState,
      messages: [
        { 
          id: '1', 
          role: 'agent', 
          content: 'Here is the answer.',
          ragContextUsed: true,
          ragContext: ['Source excerpt 1', 'Source excerpt 2']
        }
      ],
      isAwaitingApproval: false
    };

    const html = renderToString(<AgentChatPanel caseId="case-1" />);
    expect(html).toMatch(/Sources[\s\S]*?2/);
    expect(html).toContain('Source excerpt 1');
    expect(html).toContain('Source excerpt 2');
  });

  it('renders RAG provenance warning when ragContextUsed is false', () => {
    mockUseAgentChatState = {
      ...mockUseAgentChatState,
      messages: [
        { 
          id: '1', 
          role: 'agent', 
          content: 'Here is the answer.',
          ragContextUsed: false
        }
      ],
      isAwaitingApproval: false
    };

    const html = renderToString(<AgentChatPanel caseId="case-1" />);
    expect(html).toContain('No supporting case narrative found for this answer');
  });
});
