"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Flame,
  ShieldAlert,
  CheckCircle2,
  AlertOctagon,
  Scale,
  ExternalLink,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import type { BreakGlassReviewData } from './types';

interface BreakGlassReviewsTableProps {
  reviews: BreakGlassReviewData[];
  onVerdict: (
    reviewId: string,
    verdict: 'JUSTIFIED' | 'UNJUSTIFIED' | 'ESCALATED',
    notes: string
  ) => Promise<void> | void;
  className?: string;
}

export function BreakGlassReviewsTable({
  reviews,
  onVerdict,
  className = '',
}: BreakGlassReviewsTableProps) {
  const [selectedReview, setSelectedReview] = useState<BreakGlassReviewData | null>(null);
  const [verdict, setVerdict] = useState<'JUSTIFIED' | 'UNJUSTIFIED' | 'ESCALATED'>('JUSTIFIED');
  const [verdictNotes, setVerdictNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pendingCount = reviews.filter((r) => r.verdictStatus === 'AWAITING_VERDICT').length;

  const handleOpenReview = (rev: BreakGlassReviewData) => {
    setSelectedReview(rev);
    setVerdict(rev.verdictStatus === 'AWAITING_VERDICT' ? 'JUSTIFIED' : (rev.verdictStatus as any));
    setVerdictNotes(rev.verdictNotes || '');
  };

  const handleSubmitVerdict = async () => {
    if (!selectedReview) return;
    setIsSubmitting(true);
    try {
      await onVerdict(selectedReview.id, verdict, verdictNotes);
      setSelectedReview(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className={`border-border ${className}`}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Flame className="w-4 h-4 text-red-500" />
              Break-Glass Emergency Reviews
            </CardTitle>
            {pendingCount > 0 ? (
              <Badge variant="destructive" className="text-[10px] animate-pulse">
                {pendingCount} Awaiting Verdict
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] text-emerald-600 bg-emerald-500/10">
                All Cleared
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs">
            Mandatory post-hoc review of 4-hour emergency bypasses under SOP Section 14.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="border-t overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead>Officer &amp; Station</TableHead>
                <TableHead>Accessed Case</TableHead>
                <TableHead>Emergency Justification</TableHead>
                <TableHead>Triggered Time</TableHead>
                <TableHead>Verdict Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {reviews.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No emergency break-glass incidents recorded.
                  </TableCell>
                </TableRow>
              ) : (
                reviews.map((rev) => {
                  const isAwaiting = rev.verdictStatus === 'AWAITING_VERDICT';
                  const isJustified = rev.verdictStatus === 'JUSTIFIED';
                  const isUnjustified = rev.verdictStatus === 'UNJUSTIFIED';
                  const isEscalated = rev.verdictStatus === 'ESCALATED';

                  return (
                    <TableRow
                      key={rev.id}
                      className={isAwaiting ? 'bg-red-500/[0.03]' : ''}
                    >
                      <TableCell>
                        <div className="font-semibold text-foreground">{rev.officerName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {rev.officerRank} • <span className="font-mono">{rev.officerBadge}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">{rev.officerStation}</div>
                      </TableCell>

                      <TableCell className="max-w-[200px]">
                        <div className="font-semibold font-mono text-xs">{rev.caseNumber}</div>
                        <div className="text-[11px] truncate text-foreground/80" title={rev.caseTitle}>
                          {rev.caseTitle}
                        </div>
                        <Badge variant="outline" className="text-[9px] mt-0.5">
                          {rev.classification}
                        </Badge>
                      </TableCell>

                      <TableCell className="max-w-[260px]">
                        <p className="line-clamp-2 text-foreground/90 italic" title={rev.emergencyReason}>
                          &ldquo;{rev.emergencyReason}&rdquo;
                        </p>
                        <span className="text-[10px] font-mono text-muted-foreground block mt-1">
                          Hash: {rev.auditRef}
                        </span>
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        <span className="font-medium">
                          {new Date(rev.triggeredAt).toLocaleDateString()}
                        </span>
                        <span className="text-[11px] text-muted-foreground block">
                          {new Date(rev.triggeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </TableCell>

                      <TableCell>
                        {isAwaiting && (
                          <Badge variant="destructive" className="text-[10px] gap-1 font-semibold">
                            <Radio className="w-3 h-3 animate-ping" />
                            Awaiting Verdict
                          </Badge>
                        )}
                        {isJustified && (
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Justified (SOP §14)
                          </Badge>
                        )}
                        {isUnjustified && (
                          <Badge variant="destructive" className="text-[10px] gap-1">
                            <AlertOctagon className="w-3 h-3" />
                            Unjustified / Violation
                          </Badge>
                        )}
                        {isEscalated && (
                          <Badge variant="destructive" className="text-[10px] bg-purple-600 text-white gap-1">
                            <Scale className="w-3 h-3" />
                            Escalated to Vigilance
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          variant={isAwaiting ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => handleOpenReview(rev)}
                          className={`h-7 px-2.5 text-xs font-semibold ${
                            isAwaiting ? 'bg-primary hover:bg-primary/90' : ''
                          }`}
                        >
                          {isAwaiting ? 'Render Verdict' : 'View Findings'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Verdict Dialog */}
      <Dialog open={Boolean(selectedReview)} onOpenChange={(open) => !open && setSelectedReview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-primary" />
              Break-Glass Post-Hoc Supervisory Review
            </DialogTitle>
            <DialogDescription className="text-xs">
              Supervisors must assess whether emergency access complied with life-safety or imminent-evidence-loss criteria.
            </DialogDescription>
          </DialogHeader>

          {selectedReview && (
            <div className="space-y-4 text-xs py-2">
              <div className="p-3 bg-muted/40 rounded-lg space-y-1.5 border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Officer:</span>
                  <span className="font-semibold text-foreground">
                    {selectedReview.officerName} ({selectedReview.officerBadge})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Case:</span>
                  <span className="font-mono text-foreground">{selectedReview.caseNumber}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Emergency Reason:</span>
                  <p className="mt-1 p-2 bg-background rounded border text-foreground/90 italic">
                    &ldquo;{selectedReview.emergencyReason}&rdquo;
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-muted-foreground block">
                  Select Supervisory Verdict:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setVerdict('JUSTIFIED')}
                    className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                      verdict === 'JUSTIFIED'
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold ring-1 ring-emerald-500'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      Justified
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Valid life/flight emergency
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVerdict('UNJUSTIFIED')}
                    className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                      verdict === 'UNJUSTIFIED'
                        ? 'border-red-500 bg-red-500/10 text-red-700 dark:text-red-300 font-bold ring-1 ring-red-500'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <AlertOctagon className="w-3.5 h-3.5 text-red-500" />
                      Violation
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Administrative reprimand
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVerdict('ESCALATED')}
                    className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                      verdict === 'ESCALATED'
                        ? 'border-purple-500 bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold ring-1 ring-purple-500'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <Scale className="w-3.5 h-3.5 text-purple-500" />
                      Vigilance
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Internal Affairs inquiry
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-muted-foreground">
                  Supervisory Findings &amp; Rationale
                </label>
                <Textarea
                  placeholder="Record formal findings for the immutable audit ledger..."
                  value={verdictNotes}
                  onChange={(e) => setVerdictNotes(e.target.value)}
                  className="text-xs min-h-[80px]"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedReview(null)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmitVerdict}
              disabled={isSubmitting}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            >
              {isSubmitting ? 'Recording Verdict...' : 'Submit Formal Verdict'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
