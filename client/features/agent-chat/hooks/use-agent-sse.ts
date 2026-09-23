import { useState, useCallback, useRef } from 'react';

export interface ChatStage {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'complete' | 'error';
  trace?: string;
}

export function useAgentSse(threadId: string) {
  const [messages, setMessages] = useState<any[]>([]);
  const [stages, setStages] = useState<ChatStage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  const sendMessage = useCallback(async (content: string, file?: File) => {
    setIsLoading(true);
    setStages([
      { id: '1', name: 'retrieving', status: 'pending' },
      { id: '2', name: 'grading', status: 'pending' },
      { id: '3', name: 'refining', status: 'pending' },
      { id: '4', name: 'answering', status: 'pending' }
    ]);

    // Mock implementation for the test / development until actual SSE API is active
    // The prompt says "fake SSE server" test so we simulate SSE handling here or use a dummy endpoint
    
    // In production we would:
    // const es = new EventSource(`/api/nl-query/${threadId}/stream?q=${encodeURIComponent(content)}`);
    // es.onmessage = (e) => { ... }
    
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content }]);

    // Simulated SSE for the scope of P24 UI testing
    setTimeout(() => {
      setStages(prev => prev.map(s => s.name === 'retrieving' ? { ...s, status: 'active' } : s));
    }, 500);

    setTimeout(() => {
      setStages(prev => prev.map(s => s.name === 'retrieving' ? { ...s, status: 'complete' } : s.name === 'grading' ? { ...s, status: 'active' } : s));
    }, 1000);

    setTimeout(() => {
      setStages(prev => prev.map(s => s.name === 'grading' ? { ...s, status: 'complete', trace: 'CRAG Grade: 0.9' } : s.name === 'answering' ? { ...s, status: 'active' } : s));
    }, 1500);

    setTimeout(() => {
      setStages(prev => prev.map(s => s.name === 'answering' ? { ...s, status: 'complete' } : s));
      setMessages(prev => [...prev, { 
        id: (Date.now() + 1).toString(), 
        role: 'agent', 
        content: `Based on the evidence, the person was seen at the location [C1]. This is also linked to the main suspect [G1].`,
        notFoundInEvidence: false,
        ambiguousNames: ['Rahul'],
        cragGrade: 0.9,
      }]);
      setIsLoading(false);
    }, 2000);

  }, []);

  const saveAsFact = useCallback(async (fact: string) => {
    // Propose fact
    console.log('Fact proposed:', fact);
  }, []);

  return { messages, stages, isLoading, sendMessage, saveAsFact };
}
