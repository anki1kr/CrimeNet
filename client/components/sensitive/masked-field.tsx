'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

interface MaskedFieldProps {
  value: string;
  isMasked: boolean;
  personId: string;
  field: string;
}

export function MaskedField({ value, isMasked, personId, field }: MaskedFieldProps) {
  const [isRequesting, setIsRequesting] = useState(false);
  const [reason, setReason] = useState('');
  const queryClient = useQueryClient();

  const unmaskMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/unmask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personId, reason })
      });
      if (!res.ok) throw new Error('Unmask request failed');
    },
    onSuccess: () => {
      toast.success('Identity unmasked for this session');
      setIsRequesting(false);
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
    onError: () => {
      toast.error('Failed to unmask identity. Check permissions.');
    }
  });

  if (!isMasked) {
    return <span>{value}</span>;
  }

  if (isRequesting) {
    return (
      <div className="flex items-center gap-2 mt-1">
        <Input 
          size={30} 
          className="h-7 text-xs" 
          placeholder="Reason for unmasking..." 
          value={reason} 
          onChange={(e) => setReason(e.target.value)} 
        />
        <Button size="sm" variant="default" className="h-7" onClick={() => unmaskMutation.mutate()} disabled={!reason || unmaskMutation.isPending}>
          Submit
        </Button>
        <Button size="sm" variant="ghost" className="h-7" onClick={() => setIsRequesting(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 text-red-500 font-mono bg-red-50 px-1 rounded">
      [REDACTED]
      <Button size="icon" variant="ghost" className="w-5 h-5 hover:bg-red-100 rounded-full" onClick={() => setIsRequesting(true)}>
        <Eye className="w-3 h-3 text-red-700" />
      </Button>
    </span>
  );
}
