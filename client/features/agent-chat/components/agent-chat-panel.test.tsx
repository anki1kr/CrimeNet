import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AgentChatPanel } from './agent-chat-panel';
import { vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

vi.mock('../hooks/use-agent-chat', () => ({
  useAgentChat: () => ({
    messages: [
      { id: '1', role: 'agent', content: 'Here is some text [C1] and a graph node [G1]', notFoundInEvidence: false }
    ],
    sendMessage: vi.fn(),
    isAwaitingApproval: false,
    isLoading: false,
    approveProposal: vi.fn(),
    rejectProposal: vi.fn(),
  }),
}));

vi.mock('@/lib/hooks/use-can', () => ({
  useCan: () => true,
}));

describe('AgentChatPanel Citations', () => {
  it('renders [C1] and [G1] as buttons', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AgentChatPanel caseId="case-1" />
      </QueryClientProvider>
    );
    
    // Test if [C1] and [G1] buttons rendered
    const citationBtn = screen.getByText('[C1]');
    const graphBtn = screen.getByText('[G1]');
    
    expect(citationBtn).toBeInTheDocument();
    expect(graphBtn).toBeInTheDocument();
    expect(citationBtn.tagName).toBe('BUTTON');
    expect(graphBtn.tagName).toBe('BUTTON');
  });
});
