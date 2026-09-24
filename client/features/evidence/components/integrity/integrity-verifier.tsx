"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import { ShieldAlert, ShieldCheck, Fingerprint, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface IntegrityVerifierProps {
  evidenceId: string;
}

type VerificationResult = {
  status: "verified" | "mismatch";
  ledgerProofUrl?: string;
  timestamp: string;
  message: string;
};

export function IntegrityVerifier({ evidenceId }: IntegrityVerifierProps) {
  const [result, setResult] = useState<VerificationResult | null>(null);

  const verifyMutation = useMutation({
    mutationFn: async () => {
      // Real app: return fetch(`/api/evidence/${evidenceId}/verify`, { method: 'POST' }).then(r => r.json())
      return new Promise<VerificationResult>((resolve) => {
        setTimeout(() => {
          // Mock successful verification 90% of the time
          const isVerified = Math.random() > 0.1;
          resolve({
            status: isVerified ? "verified" : "mismatch",
            ledgerProofUrl: isVerified ? `https://ledger.crimenet.local/proof/${evidenceId}` : undefined,
            timestamp: new Date().toISOString(),
            message: isVerified 
              ? "Cryptographic hash matches the anchored ledger record."
              : "WARNING: Hash mismatch! The file may have been tampered with since initial capture."
          });
        }, 2000);
      });
    },
    onSuccess: (data) => {
      setResult(data);
    }
  });

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="h-5 w-5" />
          Cryptographic Integrity
        </CardTitle>
        <CardDescription>
          Verify the current file hash against the immutable ledger.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          onClick={() => verifyMutation.mutate()} 
          disabled={verifyMutation.isPending}
          className="w-full"
          variant={result?.status === "mismatch" ? "destructive" : "default"}
        >
          {verifyMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="mr-2 h-4 w-4" />
          )}
          Verify Integrity
        </Button>

        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key={result.timestamp}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`p-4 rounded-md border ${
                result.status === "verified" 
                  ? "bg-green-500/10 border-green-500/20 text-green-700 dark:text-green-400"
                  : "bg-destructive/10 border-destructive/20 text-destructive"
              }`}
            >
              <div className="flex items-start gap-3">
                {result.status === "verified" ? (
                  <ShieldCheck className="h-5 w-5 mt-0.5 flex-shrink-0 text-green-600 dark:text-green-400" />
                ) : (
                  <ShieldAlert className="h-5 w-5 mt-0.5 flex-shrink-0" />
                )}
                
                <div className="flex-1 space-y-1">
                  <h4 className="font-semibold">
                    {result.status === "verified" ? "Integrity Verified" : "Integrity Compromised"}
                  </h4>
                  <p className="text-sm opacity-90">{result.message}</p>
                  
                  {result.ledgerProofUrl && (
                    <a 
                      href={result.ledgerProofUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs font-medium underline underline-offset-2 mt-2 hover:opacity-80"
                    >
                      View Ledger Proof
                      <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
