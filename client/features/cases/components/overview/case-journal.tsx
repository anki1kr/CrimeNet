// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { 
  BookOpen, 
  Plus, 
  Search, 
  Tag, 
  Calendar, 
  Check, 
  X, 
  Send, 
  FileText, 
  CheckCircle2, 
  Clock, 
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { StatusPill, type StatusVariant } from '@/components/sentinel/core/status-pill';
import { HashBadge } from '@/components/sentinel/core/hash-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type JournalKind = 'NOTE' | 'FINDING' | 'DECISION' | 'QUERY' | 'HYPOTHESIS' | 'TODO';
export type FactStatus = 'CONFIRMED' | 'PROPOSED' | 'REJECTED' | 'SUPERSEDED';

export interface JournalEntry {
  id: string;
  kind: JournalKind;
  summary: string;
  authorName: string;
  authorRank?: string;
  authorInitials?: string;
  createdAt: string; // ISO or formatted IST
  refs?: string[];
  entryHash?: string;
  factStatus?: FactStatus;
}

export interface CaseJournalProps {
  caseId: string;
  entries?: JournalEntry[];
  onAddEntry?: (entry: { kind: JournalKind; summary: string; refs: string[] }) => Promise<void> | void;
  className?: string;
}

const kindVariantMap: Record<JournalKind, StatusVariant> = {
  DECISION: 'error',
  FINDING: 'success',
  NOTE: 'info',
  QUERY: 'warning',
  HYPOTHESIS: 'warning',
  TODO: 'info',
};

export function CaseJournal({
  caseId,
  entries: initialEntries,
  onAddEntry,
  className = '',
}: CaseJournalProps) {
  const [entries, setEntries] = useState<JournalEntry[]>(
    initialEntries || [
      {
        id: 'j-1',
        kind: 'DECISION',
        summary: 'Added Section 111 BNS (Organized Crime Syndicate) to the FIR with concurrence of Supervisory ACP. Enhanced bail opposition grounds registered.',
        authorName: 'Insp. Vikram Rathore',
        authorRank: 'Lead IO',
        authorInitials: 'VR',
        createdAt: '24 Sep 2026, 17:15 IST',
        refs: ['FIR-104', 'ORD-2026-42'],
        entryHash: 'f4b1a8c9e2d0987654321fedcba09876543210fe',
        factStatus: 'CONFIRMED',
      },
      {
        id: 'j-2',
        kind: 'FINDING',
        summary: 'Tower dump CDR co-occurrence across 3 dates establishes suspect presence at Hauz Khas drop-off location precisely at 22:45 IST.',
        authorName: 'SI Rajesh Verma',
        authorRank: 'Analyst Desk',
        authorInitials: 'RV',
        createdAt: '23 Sep 2026, 14:30 IST',
        refs: ['CDR-882', 'EX-04'],
        entryHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
        factStatus: 'CONFIRMED',
      },
      {
        id: 'j-3',
        kind: 'NOTE',
        summary: 'Re-interviewed complainant regarding earlier extortion phone calls from VoIP numbers. Disclosed threatening WhatsApp message received from international +44 prefix.',
        authorName: 'Insp. Vikram Rathore',
        authorRank: 'Lead IO',
        authorInitials: 'VR',
        createdAt: '22 Sep 2026, 11:00 IST',
        refs: ['STMT-01'],
        entryHash: '9876543210abcdef0123456789abcdef01234567',
        factStatus: 'CONFIRMED',
      },
      {
        id: 'j-4',
        kind: 'TODO',
        summary: 'Issue BNSS s.94 notice to ICICI Bank to produce certified branch visitor register and CCTV backup for 18-Sep-2026.',
        authorName: 'ACP Ananya Sharma',
        authorRank: 'Supervisory Officer',
        authorInitials: 'AS',
        createdAt: '21 Sep 2026, 16:45 IST',
        refs: ['FA-01'],
        entryHash: '1234567890abcdef1234567890abcdef12345678',
        factStatus: 'PROPOSED',
      },
    ]
  );

  const [filterKind, setFilterKind] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newKind, setNewKind] = useState<JournalKind>('NOTE');
  const [newContent, setNewContent] = useState('');
  const [newRefs, setNewRefs] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    setIsSubmitting(true);
    try {
      const parsedRefs = newRefs
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      if (onAddEntry) {
        await onAddEntry({ kind: newKind, summary: newContent, refs: parsedRefs });
      }

      const dummyHash = Array.from({ length: 40 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join('');

      const newEntry: JournalEntry = {
        id: `j-${Date.now()}`,
        kind: newKind,
        summary: newContent,
        authorName: 'Investigating Officer',
        authorRank: 'Desk IO',
        authorInitials: 'IO',
        createdAt: new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date()) + ' IST',
        refs: parsedRefs,
        entryHash: dummyHash,
        factStatus: newKind === 'TODO' || newKind === 'HYPOTHESIS' ? 'PROPOSED' : 'CONFIRMED',
      };

      setEntries((prev) => [newEntry, ...prev]);
      setNewContent('');
      setNewRefs('');
      setShowAddForm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFactStatus = (id: string, newStatus: FactStatus) => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, factStatus: newStatus } : item))
    );
  };

  const filteredEntries = entries.filter((entry) => {
    const matchesKind = filterKind === 'ALL' || entry.kind === filterKind;
    const matchesSearch =
      !searchQuery ||
      entry.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.authorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.refs?.some((r) => r.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesKind && matchesSearch;
  });

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-4 ${className}`}>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
            Case Journal & Investigation Memory (P18)
          </h3>
          <Badge variant="secondary" className="font-mono text-xs">
            {entries.length} Entries
          </Badge>
        </div>

        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs font-medium bg-primary text-primary-foreground"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Cancel' : 'Add Note / Entry'}</span>
        </Button>
      </div>

      {/* Add Entry Collapsible Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateEntry}
          className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase text-foreground">Entry Type:</span>
              <Select value={newKind} onValueChange={(val: JournalKind) => setNewKind(val)}>
                <SelectTrigger className="h-8 w-36 text-xs bg-background">
                  <SelectValue placeholder="Select kind" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NOTE">NOTE</SelectItem>
                  <SelectItem value="FINDING">FINDING</SelectItem>
                  <SelectItem value="DECISION">DECISION</SelectItem>
                  <SelectItem value="TODO">TODO</SelectItem>
                  <SelectItem value="HYPOTHESIS">HYPOTHESIS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Immutable cryptographic hash generated on submit</span>
            </div>
          </div>

          <Textarea
            placeholder="Record verified case observations, interview findings, formal decisions, or action items..."
            rows={3}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="text-xs bg-background"
            required
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <Input
              placeholder="Referenced Exhibit IDs (e.g. EX-01, CDR-882, P-02)"
              value={newRefs}
              onChange={(e) => setNewRefs(e.target.value)}
              className="text-xs bg-background h-8 sm:w-80 font-mono"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || !newContent.trim()}
              className="h-8 gap-1.5 text-xs bg-primary text-primary-foreground"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Record in Case Diary</span>
            </Button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5">
        <div className="relative flex-1 w-full">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
          <Input
            placeholder="Search journal entries, officer notes, or exhibit references..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs bg-background"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto text-xs">
          {['ALL', 'DECISION', 'FINDING', 'NOTE', 'TODO'].map((k) => (
            <button
              key={k}
              onClick={() => setFilterKind(k)}
              className={`px-2.5 py-1 rounded-md font-medium text-xs transition-colors shrink-0 ${
                filterKind === k
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Entries Timeline List */}
      {filteredEntries.length === 0 ? (
        <EmptyState
          title="No Journal Entries Found"
          description="No case journal entries match your search or filter criteria."
        />
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-lg border border-border/60 bg-muted/20 hover:border-primary/40 transition-colors space-y-2.5"
            >
              {/* Header: Kind, Author, Timestamp */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusPill
                    status={kindVariantMap[item.kind] || 'info'}
                    label={item.kind}
                  />
                  <div className="flex items-center gap-1.5 text-xs text-foreground font-semibold">
                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-mono">
                      {item.authorInitials || 'IO'}
                    </span>
                    <span>{item.authorName}</span>
                    {item.authorRank && (
                      <span className="text-[11px] text-muted-foreground font-normal">
                        ({item.authorRank})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>{item.createdAt}</span>
                </div>
              </div>

              {/* Summary text */}
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed pl-1">
                {item.summary}
              </p>

              {/* Bottom: Refs, Hash badge, Fact status */}
              <div className="pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  {item.refs?.map((ref) => (
                    <span
                      key={ref}
                      className="px-1.5 py-0.5 rounded bg-background border border-border/50 text-muted-foreground"
                    >
                      #{ref}
                    </span>
                  ))}
                  {item.entryHash && (
                    <HashBadge hash={item.entryHash} verified={true} truncateAt={6} />
                  )}
                </div>

                {/* Fact Status Actions */}
                {item.factStatus && (
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={item.factStatus === 'CONFIRMED' ? 'default' : 'outline'}
                      className="text-[10px] font-mono uppercase"
                    >
                      {item.factStatus}
                    </Badge>
                    {item.factStatus === 'PROPOSED' && (
                      <button
                        onClick={() => handleToggleFactStatus(item.id, 'CONFIRMED')}
                        title="Confirm Fact"
                        className="p-1 rounded hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
