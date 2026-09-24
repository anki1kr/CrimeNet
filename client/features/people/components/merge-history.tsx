// @ts-nocheck
"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  GitMerge, Undo2, ShieldAlert, Clock, UserCheck,
  FileText, CheckCircle2, AlertCircle, ShieldCheck,
  ChevronDown, ChevronUp, Layers, HelpCircle
} from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { ClassificationBadge } from '@/components/sentinel/core/classification-badge';
import { HashBadge } from '@/components/sentinel/core/hash-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { StatCard } from '@/components/sentinel/core/stat-card';

export interface PersonMergeItem {
  id: string;
  sourceId: string;
  sourceName: string;
  targetId: string;
  targetName: string;
  mergedById: string;
  mergedByName: string;
  mergedByRole: string;
  reason: string;
  mergedAtIST: string;
  undoneAtIST?: string;
  status: 'ACTIVE' | 'UNDONE';
  ledgerHash: string;
  sourceSnapshot: {
    aliases: string[];
    phones: string[];
    facesCount: number;
    casesCount: number;
  };
}

const SAMPLE_MERGES: PersonMergeItem[] = [
  {
    id: 'mrg_88921a',
    sourceId: 'per_unid_9012',
    sourceName: 'Unknown Suspect #204 (Alias: Chhotu)',
    targetId: 'per_01h8x9k4',
    targetName: 'Rajesh Kumar Sharma',
    mergedById: 'usr_sp_01',
    mergedByName: 'Inspector Arvind Rawat',
    mergedByRole: 'SUPERVISOR (Special Cell)',
    reason: 'Corroborated CCTV biometric match (P19 HIGH Tier 96.2%) and identical mobile tower IMEI intercept.',
    mergedAtIST: '2026-09-19 14:32 IST',
    status: 'ACTIVE',
    ledgerHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    sourceSnapshot: {
      aliases: ['Chhotu', 'Bike Rider #4'],
      phones: ['+91 99100 88721'],
      facesCount: 2,
      casesCount: 1
    }
  },
  {
    id: 'mrg_77104b',
    sourceId: 'per_fir_4412',
    sourceName: 'Raju Bihari (FIR 42 Mention)',
    targetId: 'per_01h8x9k4',
    targetName: 'Rajesh Kumar Sharma',
    mergedById: 'usr_sp_02',
    mergedByName: 'ACP Meenakshi Sundaram',
    mergedByRole: 'SUPERVISOR (Crime Branch)',
    reason: 'Admitted alias confirmed via statement u/s 164 CrPC by co-accused Vikram Sharma.',
    mergedAtIST: '2026-08-10 11:15 IST',
    undoneAtIST: '2026-08-12 16:40 IST',
    status: 'UNDONE',
    ledgerHash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    sourceSnapshot: {
      aliases: ['Raju Bihari'],
      phones: [],
      facesCount: 1,
      casesCount: 1
    }
  }
];

export interface MergeHistoryProps {
  personId?: string;
  isSupervisor?: boolean;
  className?: string;
}

export function MergeHistory({
  personId = 'per_01h8x9k4',
  isSupervisor = true,
  className = ''
}: MergeHistoryProps) {
  const [merges, setMerges] = useState<PersonMergeItem[]>(SAMPLE_MERGES);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [undoTarget, setUndoTarget] = useState<PersonMergeItem | null>(null);
  const [undoReason, setUndoReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleConfirmUndo = async () => {
    if (!undoTarget || !undoReason.trim()) return;
    setIsProcessing(true);

    try {
      // Calls entity resolution undo endpoint: POST /api/entity-resolution/merges/:id/undo
      await new Promise((r) => setTimeout(r, 600));

      setMerges((prev) =>
        prev.map((m) =>
          m.id === undoTarget.id
            ? { ...m, status: 'UNDONE', undoneAtIST: '2026-09-24 19:35 IST' }
            : m
        )
      );
      setUndoTarget(null);
      setUndoReason('');
    } finally {
      setIsProcessing(false);
    }
  };

  const activeMerges = merges.filter((m) => m.status === 'ACTIVE');

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Supervisor Clearance Banner & Stats */}
      <div className="bg-background border border-foreground/15 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <GitMerge className="w-5 h-5 text-primary shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">Entity Resolution &amp; Merge Audit</h3>
              {isSupervisor ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-verified/10 text-verified border border-verified/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> SUPERVISOR CLEARANCE ACTIVE
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-attention/10 text-attention border border-attention/30 flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" /> READ ONLY (INVESTIGATOR)
                </span>
              )}
            </div>
            <p className="text-xs text-foreground/60">
              Cryptographically audited entity fusion history with rollback capability u/s 173 CrPC.
            </p>
          </div>
        </div>

        <ClassificationBadge level="RESTRICTED" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Total Recorded Merges" value={merges.length} icon={<GitMerge className="w-4 h-4" />} />
        <StatCard title="Active Fused Identities" value={activeMerges.length} icon={<CheckCircle2 className="w-4 h-4 text-verified" />} />
        <StatCard title="Reversed / Undone" value={merges.filter((m) => m.status === 'UNDONE').length} icon={<Undo2 className="w-4 h-4 text-threat" />} />
      </div>

      {/* Merges List */}
      {merges.length === 0 ? (
        <EmptyState
          title="No Merge History"
          description="This subject record has not undergone entity resolution or identity deduplication."
        />
      ) : (
        <div className="space-y-4">
          {merges.map((merge) => {
            const isExpanded = expandedId === merge.id;
            const isUndone = merge.status === 'UNDONE';

            return (
              <div
                key={merge.id}
                className={`bg-background border rounded-xl overflow-hidden shadow-sm transition-all ${
                  isUndone ? 'opacity-70 border-foreground/10' : 'border-foreground/15 hover:border-foreground/25'
                }`}
              >
                <div className="p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-foreground">MERGE #{merge.id}</span>
                      <StatusPill
                        status={isUndone ? 'error' : 'success'}
                        label={isUndone ? 'UNDONE / SEVERED' : 'ACTIVE MERGE'}
                      />
                      <span className="text-xs text-foreground/50 flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3" /> {merge.mergedAtIST}
                      </span>
                    </div>

                    {!isUndone && isSupervisor && (
                      <button
                        onClick={() => setUndoTarget(merge)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-threat/10 hover:bg-threat/20 text-threat text-xs font-semibold transition-colors self-start md:self-auto"
                      >
                        <Undo2 className="w-3.5 h-3.5" /> Undo Merge
                      </button>
                    )}
                  </div>

                  {/* Merge Flow visualization */}
                  <div className="grid grid-cols-1 md:grid-cols-11 gap-2 items-center bg-foreground/[0.02] border border-foreground/10 rounded-lg p-3 text-xs">
                    <div className="md:col-span-5 space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-foreground/50">Source Persona</span>
                      <h5 className="font-semibold text-foreground truncate">{merge.sourceName}</h5>
                      <span className="font-mono text-[10px] text-foreground/50">ID: {merge.sourceId}</span>
                    </div>

                    <div className="md:col-span-1 flex justify-center text-foreground/40 font-bold">
                      ➔
                    </div>

                    <div className="md:col-span-5 space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-foreground/50">Target Persona (Current)</span>
                      <h5 className="font-semibold text-foreground truncate">{merge.targetName}</h5>
                      <span className="font-mono text-[10px] text-foreground/50">ID: {merge.targetId}</span>
                    </div>
                  </div>

                  {/* Justification & Supervisor Notes */}
                  <div className="text-xs space-y-1">
                    <span className="text-foreground/50 font-semibold block text-[11px]">Audit Justification:</span>
                    <p className="text-foreground/80 leading-relaxed bg-foreground/[0.01] p-2.5 rounded border border-foreground/10">
                      {merge.reason}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-2 border-t border-foreground/10">
                    <div className="flex items-center gap-2 text-foreground/60">
                      <UserCheck className="w-4 h-4 text-primary" />
                      <span>Authorized by <strong>{merge.mergedByName}</strong> ({merge.mergedByRole})</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <HashBadge hash={merge.ledgerHash} label="Ledger Anchor" />
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : merge.id)}
                        className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
                      >
                        {isExpanded ? 'Hide Snapshot' : 'Inspect Pre-Merge Snapshot'}
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Pre-merge snapshot drawer */}
                {isExpanded && (
                  <div className="border-t border-foreground/10 bg-foreground/[0.02] p-4 text-xs space-y-3">
                    <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-foreground/70">
                      <Layers className="w-3.5 h-3.5 text-primary" /> Source Record Snapshot Prior to Merger
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-2.5 rounded bg-background border border-foreground/10">
                        <span className="text-foreground/50 block text-[10px]">Pre-merge Aliases:</span>
                        <span className="font-semibold text-foreground">{merge.sourceSnapshot.aliases.join(', ') || 'None'}</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-foreground/10">
                        <span className="text-foreground/50 block text-[10px]">Pre-merge Phones:</span>
                        <span className="font-mono font-semibold text-foreground">{merge.sourceSnapshot.phones.join(', ') || 'None'}</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-foreground/10">
                        <span className="text-foreground/50 block text-[10px]">Associated Faces:</span>
                        <span className="font-semibold text-foreground">{merge.sourceSnapshot.facesCount} Embeddings</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-foreground/10">
                        <span className="text-foreground/50 block text-[10px]">Linked Cases:</span>
                        <span className="font-semibold text-foreground">{merge.sourceSnapshot.casesCount} FIRs</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Undo Merge Confirmation Dialog */}
      <AnimatePresence>
        {undoTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-background border border-foreground/20 rounded-xl p-6 max-w-lg w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-2 text-threat">
                <ShieldAlert className="w-6 h-6" />
                <h4 className="text-base font-bold text-foreground">Reverse Entity Merge #{undoTarget.id}</h4>
              </div>

              <p className="text-xs text-foreground/70 leading-relaxed">
                Undoing this merge will restore <strong>{undoTarget.sourceName}</strong> as an independent entity in the criminal registry and sever all co-mingled relationships and evidence graphs.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Mandatory Supervisor Rollback Justification:
                </label>
                <textarea
                  value={undoReason}
                  onChange={(e) => setUndoReason(e.target.value)}
                  placeholder="State the investigative rationale or forensic finding requiring severance of these entities..."
                  rows={3}
                  className="w-full text-xs p-2.5 rounded-lg border border-foreground/20 bg-background focus:outline-none focus:ring-2 focus:ring-threat"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => { setUndoTarget(null); setUndoReason(''); }}
                  disabled={isProcessing}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-foreground/20 hover:bg-foreground/5 text-foreground/70"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmUndo}
                  disabled={isProcessing || !undoReason.trim()}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-threat text-white hover:bg-threat/90 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  {isProcessing ? 'Severing Entities...' : 'Confirm Rollback'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default MergeHistory;
