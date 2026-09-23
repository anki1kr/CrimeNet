import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MaskedField } from './masked-field';
import { vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

// Mock the API client
vi.mock('@/lib/api/client', () => ({
  apiClient: {
    POST: vi.fn().mockResolvedValue({ data: { unmaskedValue: '12345' } }),
  },
}));

// Mock fetch
global.fetch = vi.fn().mockResolvedValue({ ok: true });

describe('MaskedField', () => {
  it('renders REDACTED initially when masked', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MaskedField 
          value="12345"
          isMasked={true}
          personId="person-1" 
          field="phone"
        />
      </QueryClientProvider>
    );
    expect(screen.getByText('[REDACTED]')).toBeInTheDocument();
  });
  
  it('shows unmask reason input after clicking unmask button', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MaskedField 
          value="12345"
          isMasked={true}
          personId="person-1" 
          field="phone"
        />
      </QueryClientProvider>
    );
    
    const unmaskBtn = screen.getByRole('button');
    fireEvent.click(unmaskBtn);
    
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Reason for unmasking...')).toBeInTheDocument();
    });
  });
});
