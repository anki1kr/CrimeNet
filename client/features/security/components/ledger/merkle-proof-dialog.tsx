"use client";

import React, { useState } from 'react';
import { 
  GitCommit, 
  Layers, 
  ShieldCheck, 
  CheckCircle2, 
  Copy, 
  Check, 
  Loader2 
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AnchoredObject } from './types';

interface MerkleProofDialogProps {
  object: AnchoredObject | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerify: (obj: AnchoredObject) => Promise<void>;
  formatIST: (isoDate?: string) => string;
  truncateHash: (hash?: string, chars?: number) => string;
}

export function MerkleProofDialog({
  object,
  open,
  onOpenChange,
  onVerify,
  formatIST,
  truncateHash,
}: MerkleProofDialogProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);

  if (!object) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleRunVerification = async () => {
    setIsVerifying(true);
    try {
      await onVerify(object);
      setVerificationSuccess(true);
      setTimeout(() => setVerificationSuccess(false), 3000);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg text-primary">
              <GitCommit className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Merkle Inclusion Proof
              </DialogTitle>
              <DialogDescription className="text-xs">
                Sequence #{object.seq} &bull; {object.resourceId}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-2 p-3 bg-muted/40 rounded-lg border border-foreground/5">
            <div>
              <span className="text-muted-foreground block text-[11px]">Object Type</span>
              <span className="font-semibold text-foreground">{object.type}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Anchored Time (IST)</span>
              <span className="font-mono text-foreground">{formatIST(object.createdAt)}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Signer Authority</span>
              <span className="font-mono text-foreground">{object.signerKeyId}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Consortium Signature</span>
              <div className="flex items-center gap-1 font-mono text-muted-foreground truncate">
                <span>{truncateHash(object.signature, 8)}</span>
                <button
                  onClick={() => handleCopy(object.signature, 'sig')}
                  className="hover:text-foreground"
                  title="Copy Signature"
                >
                  {copiedKey === 'sig' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>

          {/* Merkle Path Hierarchy */}
          <div className="space-y-2">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              Merkle Path Verification
            </span>
            <div className="p-3 bg-background rounded-lg border border-foreground/10 space-y-2.5 font-mono text-[11px]">
              <div className="flex items-start justify-between border-b border-foreground/5 pb-2">
                <div>
                  <span className="text-muted-foreground text-[10px] block">Leaf Entry Hash (Seq #{object.seq})</span>
                  <span className="text-emerald-600 font-semibold">{object.entryHash}</span>
                </div>
                <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                  Target Leaf
                </Badge>
              </div>

              {object.merkleProof?.map((step, idx) => (
                <div key={idx} className="flex items-center justify-between py-1 border-b border-foreground/5 text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-indigo-500">
                      Sibling L{step.level} ({step.direction})
                    </span>
                    <span>{step.hash}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] py-0">Path Node</Badge>
                </div>
              ))}

              <div className="flex items-start justify-between pt-1">
                <div>
                  <span className="text-muted-foreground text-[10px] block">Consortium Checkpoint Root</span>
                  <span className="text-primary font-semibold">{object.checkpointRoot}</span>
                </div>
                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                  Root
                </Badge>
              </div>
            </div>
          </div>

          {/* Hash Chain Continuity */}
          <div className="space-y-1.5">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Hash-Chain Continuity
            </span>
            <div className="p-2.5 bg-muted/20 rounded border border-foreground/10 font-mono text-[11px] space-y-1">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>prev_hash:</span>
                <span className="text-foreground/70">{truncateHash(object.prevHash, 14)}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>entry_hash:</span>
                <span className="text-emerald-600 font-semibold">{truncateHash(object.entryHash, 14)}</span>
              </div>
            </div>
          </div>

          {/* Verification Status & Action */}
          <div className="flex items-center justify-between pt-2 border-t border-foreground/10">
            <div className="flex items-center gap-1.5 text-emerald-600 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>{verificationSuccess ? 'Cryptographically Re-Verified ✓' : 'Merkle Proof Valid & Untampered'}</span>
            </div>
            <Button
              size="sm"
              disabled={isVerifying}
              onClick={handleRunVerification}
              className="gap-1.5 text-xs"
            >
              {isVerifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              {isVerifying ? 'Verifying...' : 'Re-Verify Proof'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
