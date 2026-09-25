// @ts-nocheck
'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  RotateCcw,
  LogOut,
  Copy,
  Check,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [timestamp, setTimestamp] = useState(() => new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
  const [requestId] = useState(() => error?.digest || `CRIT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`);

  useEffect(() => {
    // Audit-safe log (no user data or PII)
    console.error('[Sentinel-GlobalError] Unhandled Platform Exception:', error?.name, error?.digest);
  }, [error]);

  const handleCopy = () => {
    const diagnosticPayload = JSON.stringify(
      {
        requestId,
        timestamp,
        errorName: error?.name || 'Error',
        digest: error?.digest || 'N/A',
        message: error?.message || 'Unknown fatal platform error',
      },
      null,
      2
    );
    navigator.clipboard.writeText(diagnosticPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEmergencyReset = () => {
    try {
      sessionStorage.clear();
      localStorage.removeItem('crimenet_session_state');
    } catch {
      // Ignore storage errors in emergency recovery
    }
    window.location.href = '/login?reason=critical_fault';
  };

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090b10] text-[#e1e4ea] font-sans antialiased flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 select-none">
        {/* Subtle grid pattern background */}
        <div className="fixed inset-0 bg-[radial-gradient(#1e2433_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

        <div className="relative z-10 w-full max-w-2xl">
          {/* Classification & Header */}
          <div className="flex items-center justify-between border-b border-[#2d3748] pb-3 mb-6 font-mono text-xs uppercase tracking-widest text-[#94a3b8]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600 animate-ping" />
              <span className="text-white font-bold">SENTINEL-DEFENSE // ROOT FAULT</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-red-500/40 bg-red-500/10 text-red-400 text-[11px] font-bold">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>CRITICAL KERNEL EXCEPTION</span>
            </div>
          </div>

          {/* Main Card */}
          <div className="rounded-xl border border-[#2d3748] bg-[#0f131c]/90 backdrop-blur-md shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 shadow-inner">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Fatal Platform Interruption
                </h1>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  The primary application shell encountered an unrecoverable client-side fault. In compliance with security safeguards, active operations have been paused to protect intelligence data integrity.
                </p>
              </div>
            </div>

            {/* Diagnostic Box */}
            <div className="rounded-lg border border-[#262f40] bg-[#090c14] p-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between text-[#94a3b8] border-b border-[#202736] pb-2">
                <span className="font-semibold text-white/90 uppercase tracking-wider">
                  Incident Diagnostic Telemetry
                </span>
                <span className="text-red-400">LEVEL: HIGH</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[#94a3b8]">
                <div>
                  <span className="text-[#64748b] block text-[10px] uppercase">Incident Code</span>
                  <span className="text-white font-medium">SYS_KERNEL_UNCAUGHT_EXCEPTION</span>
                </div>
                <div>
                  <span className="text-[#64748b] block text-[10px] uppercase">Audit Timestamp</span>
                  <span className="text-white font-medium">{timestamp || 'RECORDING...'}</span>
                </div>
                <div className="sm:col-span-2 flex items-center justify-between bg-[#131824] p-2 rounded border border-[#262f40]">
                  <div>
                    <span className="text-[#64748b] block text-[10px] uppercase">Incident / Request ID</span>
                    <span className="text-cyan-400 font-bold text-xs select-all">{requestId}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded bg-[#1e2638] hover:bg-[#2d3748] border border-[#3b475e] transition-colors text-white"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-400 font-sans">Report Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span className="font-sans">Copy Incident Data</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Technical Trace Accordion */}
              <div className="pt-2 border-t border-[#202736]">
                <button
                  type="button"
                  onClick={() => setShowDetails(!showDetails)}
                  className="flex items-center justify-between w-full text-[11px] text-[#64748b] hover:text-white transition-colors"
                >
                  <span>{showDetails ? 'Hide Sanitized Diagnostic Details' : 'Show Sanitized Diagnostic Details'}</span>
                  {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
                {showDetails && (
                  <div className="mt-2 p-2.5 rounded bg-[#0b0e17] border border-[#202736] text-[11px] text-[#cbd5e1] overflow-x-auto whitespace-pre-wrap max-h-32">
                    {error?.name}: {error?.message || 'No extended error information available.'}
                    {'\n'}Digest: {error?.digest || 'None provided'}
                  </div>
                )}
              </div>
            </div>

            {/* Clear Next Steps */}
            <div className="space-y-3">
              <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#94a3b8]">
                Recovery Procedures
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => reset()}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm transition-colors shadow-lg shadow-cyan-900/20"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart Application Engine</span>
                </button>

                <button
                  type="button"
                  onClick={handleEmergencyReset}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a2130] hover:bg-[#252f44] border border-[#2d3748] text-white font-medium text-sm transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Flush Session & Re-authenticate</span>
                </button>
              </div>
            </div>

            {/* Footer Notice */}
            <div className="pt-3 border-t border-[#202736] flex items-center justify-between text-[11px] font-mono text-[#64748b]">
              <span>FAIL-SAFE SECURITY LOCK ACTIVATED</span>
              <span>CHAIN-OF-CUSTODY PRESERVED</span>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
