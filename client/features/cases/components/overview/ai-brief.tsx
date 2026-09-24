// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { 
  Sparkles, 
  RefreshCw, 
  FileText, 
  CheckCircle2, 
  Copy, 
  Check, 
  Download, 
  ExternalLink, 
  ShieldCheck, 
  Quote, 
  X,
  BookOpen,
  Info
} from 'lucide-react';
import { HashBadge } from '@/components/sentinel/core/hash-badge';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

export interface CitationItem {
  id: string; // e.g. "DOC-01"
  title: string;
  sourceType: 'EVIDENCE_FILE' | 'CDR_DUMP' | 'WITNESS_STATEMENT' | 'BANK_RECORD';
  snippet: string;
  hash?: string;
  verified?: boolean;
  date?: string;
  fileId?: string;
}

export interface BriefSection {
  title: string;
  content: string;
  citationIds: string[];
}

export interface AIBriefData {
  id: string;
  generatedAt: string;
  model: string;
  groundingScore: number; // e.g. 0.98 (98%)
  hallucinationRate: number; // e.g. 0.0
  sections: BriefSection[];
  citations: Record<string, CitationItem>;
}

export interface AIBriefProps {
  caseId: string;
  initialData?: AIBriefData;
  onRegenerate?: () => Promise<void> | void;
  className?: string;
}

export function AIBrief({
  caseId,
  initialData,
  onRegenerate,
  className = '',
}: AIBriefProps) {
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeCitation, setActiveCitation] = useState<CitationItem | null>(null);

  const defaultData: AIBriefData = {
    id: 'brief-01',
    generatedAt: '24 Sep 2026, 18:40 IST',
    model: 'CrimeNet CRAG Agentic v2 (LangGraph + Pinecone Hybrid)',
    groundingScore: 0.98,
    hallucinationRate: 0.0,
    sections: [
      {
        title: 'Executive Summary',
        content:
          'Investigation into syndicated fraud and extortion operations reveals a coordinated 3-tier Hawala conduit operating across South Delhi and Haryana [DOC-01]. Primary suspect Rajesh @ Raju Pehelwan directed fund exfiltration into 6 mule bank accounts within 48 hours of extortion demands [EVD-04]. Digital forensics confirm active burner lines operating in tower sectors overlapping the primary victim’s residence [CDR-882].',
        citationIds: ['DOC-01', 'EVD-04', 'CDR-882'],
      },
      {
        title: 'Modus Operandi & Pattern Analysis',
        content:
          'The syndicate targeted high-net-worth real estate proprietors using spoofed VoIP gateways. Victims were intimidated with fabricated FIR threats followed by extortion demands settled via cash drops and instant IMPS/UPI routing through shell merchant accounts [DOC-01] [STMT-02]. Pattern analysis matches unsolved Case 88/2026 (Connaught Place) with 94% vector cosine similarity.',
        citationIds: ['DOC-01', 'STMT-02'],
      },
      {
        title: 'Key Suspects & Affiliated Nodes',
        content:
          'Rajesh @ Raju Pehelwan (Lead Coordinator): Identified via ANPR camera footage driving a black Scorpio (DL 01 AB 8844) exiting the drop location at 23:14 IST [EVD-04]. Two secondary couriers (identified in CDR logs as Nodes C-1 and C-2) handled cash collections and SIM swaps [CDR-882].',
        citationIds: ['EVD-04', 'CDR-882'],
      },
      {
        title: 'Recommended Investigative Actions',
        content:
          '1. Issue BNSS Section 94 notice to ICICI Bank to freeze beneficiary account #9842. 2. Request mutual forensic disclosure for Cross-Station Blind Hit (Cyber Crime PS Cyberabad). 3. Apply for electronic surveillance warrant on newly observed IMEI 864209048123901 [CDR-882].',
        citationIds: ['CDR-882'],
      },
    ],
    citations: {
      'DOC-01': {
        id: 'DOC-01',
        title: 'FIR Complaint Copy & Initial Investigation Log',
        sourceType: 'EVIDENCE_FILE',
        snippet:
          '"Complainant states that on 18-Sep-2026 at approximately 16:30 hours, three extortion calls were received threatening family members and demanding cash payments of INR 45 Lakhs to be deposited in split tranches..."',
        hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        verified: true,
        date: '18 Sep 2026',
        fileId: 'evd-doc-01',
      },
      'EVD-04': {
        id: 'EVD-04',
        title: 'Traffic ANPR CCTV Camera Extract (Toll Gate Sector 4)',
        sourceType: 'EVIDENCE_FILE',
        snippet:
          '"Video timestamp 23:14:02 IST records Black Mahindra Scorpio DL 01 AB 8844 speeding through lane 3 without paying FASTag. Driver profile correlates with suspect Rajesh Pehelwan facial biometric embedding (cosine 0.89)..."',
        hash: '4a6f7b889c02d13e9a5521b4f80029c71a39d892e541b6c00f12a45d7b32810e',
        verified: true,
        date: '20 Sep 2026',
        fileId: 'evd-cctv-04',
      },
      'CDR-882': {
        id: 'CDR-882',
        title: 'Airtel Tower Dump Sector 14 Extraction Log',
        sourceType: 'CDR_DUMP',
        snippet:
          '"Target MSISDN +91 98101 23456 logged 14 outbound voice sessions between 21:00 and 23:30 IST. Cell ID 404-45-12938 indicates direct line of sight to crime scene radius (approx 450m)..."',
        hash: 'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
        verified: true,
        date: '21 Sep 2026',
        fileId: 'evd-cdr-882',
      },
      'STMT-02': {
        id: 'STMT-02',
        title: 'Witness Statement - Bank Branch Operations Manager',
        sourceType: 'WITNESS_STATEMENT',
        snippet:
          '"Witness confirms two unverified cash withdrawals of INR 9,50,000 each carried out via bearer cheques within 15 minutes of deposit clearing..."',
        hash: 'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35',
        verified: true,
        date: '22 Sep 2026',
        fileId: 'evd-stmt-02',
      },
    },
  };

  const brief = initialData || defaultData;

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    try {
      if (onRegenerate) {
        await onRegenerate();
      } else {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopyBrief = () => {
    const text = brief.sections
      .map((s) => `${s.title.toUpperCase()}\n${s.content}`)
      .join('\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper to render text with clickable citation badges
  const renderRichText = (text: string) => {
    const parts = text.split(/(\[[A-Z0-9_-]+\])/g);
    return parts.map((part, index) => {
      const match = part.match(/^\[([A-Z0-9_-]+)\]$/);
      if (match) {
        const citationId = match[1];
        const citation = brief.citations[citationId];
        return (
          <button
            key={index}
            onClick={() => setActiveCitation(citation || { id: citationId, title: citationId, sourceType: 'EVIDENCE_FILE', snippet: 'Evidence citation record' })}
            className="inline-flex items-center mx-1 px-1.5 py-0.2 rounded text-[11px] font-mono font-semibold bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary transition-colors border border-primary/20"
            title={`View Source Citation ${citationId}`}
          >
            [{citationId}]
          </button>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-4 ${className}`}>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
              Executive AI Intelligence Brief (P17)
            </h3>
            <Badge variant="outline" className="font-mono text-[10px] text-emerald-500 border-emerald-500/20 bg-emerald-500/5">
              <ShieldCheck className="w-3 h-3 mr-1 inline" />
              {Math.round(brief.groundingScore * 100)}% Grounded
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
            <span>Generated: {brief.generatedAt}</span>
            <span>•</span>
            <span className="truncate max-w-xs">{brief.model}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs font-medium"
            onClick={handleCopyBrief}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>

          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs font-medium bg-primary text-primary-foreground"
            disabled={isRegenerating}
            onClick={handleRegenerate}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
            <span>{isRegenerating ? 'Synthesizing...' : 'Regenerate Brief'}</span>
          </Button>
        </div>
      </div>

      {/* Synthesis Narrative Sections */}
      <div className="space-y-4 text-sm text-foreground/90 leading-relaxed">
        {brief.sections.map((section, idx) => (
          <div key={idx} className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              {section.title}
            </h4>
            <div className="pl-3 border-l-2 border-border/50 text-xs sm:text-sm text-foreground">
              {renderRichText(section.content)}
            </div>
          </div>
        ))}
      </div>

      {/* Citations Footer summary strip */}
      <div className="pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-muted-foreground">
          <Quote className="w-3.5 h-3.5 text-primary" />
          <span>Citations ({Object.keys(brief.citations).length} verified exhibits):</span>
          {Object.keys(brief.citations).map((cId) => (
            <button
              key={cId}
              onClick={() => setActiveCitation(brief.citations[cId])}
              className="px-2 py-0.5 rounded bg-muted/60 hover:bg-muted font-bold text-[11px] text-foreground transition-colors border border-border/40"
            >
              [{cId}]
            </button>
          ))}
        </div>

        <span className="text-[11px] text-muted-foreground">
          Click any citation tag for chain-of-custody verification.
        </span>
      </div>

      {/* Interactive Citation Drawer / Sheet */}
      <Sheet open={!!activeCitation} onOpenChange={(open) => !open && setActiveCitation(null)}>
        <SheetContent side="right" className="w-[360px] sm:w-[450px] p-6 space-y-4">
          <SheetHeader>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {activeCitation?.id}
              </Badge>
              <StatusPill status="success" label="CRAG Grounded" />
            </div>
            <SheetTitle className="text-base font-semibold">
              {activeCitation?.title}
            </SheetTitle>
            <SheetDescription className="text-xs font-mono">
              Source: {activeCitation?.sourceType} • Dated {activeCitation?.date}
            </SheetDescription>
          </SheetHeader>

          {activeCitation && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="space-y-1.5">
                <span className="font-semibold text-muted-foreground uppercase text-[10px] tracking-wider">
                  Verbatim Excerpt from Case Exhibit
                </span>
                <div className="p-3 rounded-lg bg-muted/50 border border-border/60 font-serif italic text-foreground leading-relaxed">
                  {activeCitation.snippet}
                </div>
              </div>

              {activeCitation.hash && (
                <div className="space-y-1.5">
                  <span className="font-semibold text-muted-foreground uppercase text-[10px] tracking-wider">
                    BSA Cryptographic Ledger Hash
                  </span>
                  <div>
                    <HashBadge hash={activeCitation.hash} verified={activeCitation.verified} />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-2 text-xs"
                  onClick={() => {
                    setActiveCitation(null);
                    window.location.hash = '#evidence';
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Inspect in Evidence Vault</span>
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
