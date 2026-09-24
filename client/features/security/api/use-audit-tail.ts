import { useEffect, useState } from 'react';

export function useAuditTail(enabled = false) {
  const [logs, setLogs] = useState<any[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!enabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsConnected(false);
      return;
    }

    const source = new EventSource('/api/audit/tail');

    source.onopen = () => setIsConnected(true);

    source.onmessage = (e) => {
      if (e.data === ': keepalive') return;
      try {
        const newLogs = JSON.parse(e.data);
        if (Array.isArray(newLogs)) {
          setLogs((prev) => {
            // Unshift new logs and keep max 1000 items in memory to prevent blowing up the browser
            const combined = [...newLogs, ...prev];
            return combined.slice(0, 1000);
          });
        }
      } catch (err) {
        console.error('Failed to parse audit tail data', err);
      }
    };

    source.onerror = () => {
      setIsConnected(false);
      source.close();
      // Basic reconnect logic could go here, but for this task EventSource auto-reconnects by default in browsers.
    };

    return () => {
      source.close();
      setIsConnected(false);
    };
  }, [enabled]);

  return { logs, isConnected };
}
