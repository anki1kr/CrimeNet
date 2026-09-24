// @ts-nocheck
'use client';

import React, { useState } from 'react';
import {
  PhoneCall,
  CreditCard,
  FileText,
  StickyNote,
  Scale,
  MapPin,
  ShieldCheck,
  Copy,
  Check,
  Clock,
  Compass,
  User,
  Share2,
  X
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  TimelineEvent,
  TIMELINE_TYPE_CONFIG,
  formatTimelineIST,
  formatTimelineTimeIST
} from '../types';

export interface TimelineEventCardProps {
  event: TimelineEvent;
  onClose?: () => void;
  onFocusGraph?: (event: TimelineEvent) => void;
  onLocateMap?: (event: TimelineEvent) => void;
  onFilterWindow?: (event: TimelineEvent) => void;
  className?: string;
  compact?: boolean;
}

export function getTimelineTypeIcon(type: string, className = 'w-4 h-4') {
  switch (type) {
    case 'call': return <PhoneCall className={className} />;
    case 'transaction': return <CreditCard className={className} />;
    case 'evidence_upload': return <FileText className={className} />;
    case 'note': return <StickyNote className={className} />;
    case 'decision': return <Scale className={className} />;
    case 'location': return <MapPin className={className} />;
    default: return <FileText className={className} />;
  }
}

export function TimelineEventCard({
  event,
  onClose,
  onFocusGraph,
  onLocateMap,
  onFilterWindow,
  className = '',
  compact = false
}: TimelineEventCardProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const typeCfg = TIMELINE_TYPE_CONFIG[event.type] || TIMELINE_TYPE_CONFIG.note;
  const provenance = event.provenance;

  const handleCopyHash = () => {
    if (provenance?.sha256Hash) {
      navigator.clipboard.writeText(provenance.sha256Hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const handleFocusGraph = () => {
    if (onFocusGraph) {
      onFocusGraph(event);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('crimenet:graph-focus', {
          detail: { eventId: event.id, entities: event.entities || [] }
        })
      );
    }
  };

  const handleLocateMap = () => {
    if (onLocateMap) {
      onLocateMap(event);
    } else if (typeof window !== 'undefined' && event.location) {
      window.dispatchEvent(
        new CustomEvent('crimenet:map-locate', {
          detail: {
            lat: event.location.lat,
            lng: event.location.lng,
            cellTowerId: event.location.cellTowerId,
            title: event.title
          }
        })
      );
    }
  };

  const handleFilterWindow = () => {
    if (onFilterWindow) {
      onFilterWindow(event);
    } else if (typeof window !== 'undefined') {
      const eventTime = new Date(event.timestamp).getTime();
      const halfHour = 30 * 60 * 1000;
      const windowRange = [new Date(eventTime - halfHour), new Date(eventTime + halfHour)];
      window.dispatchEvent(
        new CustomEvent('crimenet:timeline-brush', {
          detail: { range: windowRange, caseId: event.caseId }
        })
      );
    }
  };

  return (
    <Card className={`border shadow-sm bg-card text-card-foreground overflow-hidden ${className}`}>
      {/* Header */}
      <CardHeader className="p-4 pb-2 border-b bg-muted/30">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${typeCfg.badgeBg}`}>
              {getTimelineTypeIcon(event.type, 'w-3.5 h-3.5')}
              {typeCfg.label}
            </span>
            {event.severity && (
              <Badge
                variant={event.severity === 'critical' || event.severity === 'high' ? 'destructive' : 'secondary'}
                className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0"
              >
                {event.severity}
              </Badge>
            )}
            {event.reliability && (
              <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">
                Tier {event.reliability}
              </Badge>
            )}
          </div>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>

        <CardTitle className="text-base font-semibold leading-tight mt-2 flex items-center justify-between">
          <span>{event.title}</span>
        </CardTitle>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 font-mono">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-muted-foreground" />
            {formatTimelineIST(event.timestamp)}
          </span>
          {event.endTimestamp && (
            <span>to {formatTimelineTimeIST(event.endTimestamp)}</span>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4 text-sm">
        {/* Summary Description */}
        {event.summary && (
          <p className="text-muted-foreground leading-relaxed text-xs sm:text-sm">
            {event.summary}
          </p>
        )}

        {/* Dynamic Detail Attributes */}
        {event.details && Object.keys(event.details).length > 0 && (
          <div className="grid grid-cols-2 gap-2 bg-muted/40 p-2.5 rounded-md border text-xs">
            {Object.entries(event.details).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <span className="text-muted-foreground capitalize font-medium text-[11px]">
                  {k.replace(/([A-Z])/g, ' $1')}
                </span>
                <span className="font-mono text-foreground truncate select-all">
                  {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Location Section */}
        {event.location && (
          <div className="flex items-center justify-between p-2 rounded-md bg-cyan-500/5 border border-cyan-500/20 text-xs">
            <div className="flex items-center gap-2 truncate">
              <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <div className="truncate">
                {event.location.address && (
                  <span className="text-foreground font-medium mr-1.5">{event.location.address}</span>
                )}
                {event.location.cellTowerId && (
                  <span className="font-mono text-muted-foreground text-[11px]">
                    Cell: {event.location.cellTowerId}
                  </span>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px] text-cyan-600 dark:text-cyan-400 px-2"
              onClick={handleLocateMap}
            >
              Locate
            </Button>
          </div>
        )}

        {/* Entities Section */}
        {event.entities && event.entities.length > 0 && (
          <div className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Involved Entities ({event.entities.length})
            </span>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {event.entities.map((ent) => (
                <Badge
                  key={ent.id}
                  variant="secondary"
                  className="text-xs cursor-pointer hover:bg-secondary/80 flex items-center gap-1"
                  onClick={handleFocusGraph}
                >
                  <User className="w-3 h-3 text-muted-foreground" />
                  <span>{ent.name}</span>
                  {ent.role && (
                    <span className="text-[10px] text-muted-foreground font-mono">
                      ({ent.role})
                    </span>
                  )}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Provenance Box (Chain of Custody) */}
        {provenance && (
          <div className="rounded-lg border bg-background/80 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-1.5 text-foreground">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Chain of Custody & Provenance
              </span>
              {provenance.verified ? (
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px]">
                  Ledger Verified
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30">
                  Pending Verification
                </Badge>
              )}
            </div>

            <div className="space-y-1 text-[11px] text-muted-foreground">
              {provenance.sourceType && (
                <div className="flex justify-between">
                  <span>Source:</span>
                  <span className="font-medium text-foreground">{provenance.sourceType}</span>
                </div>
              )}
              {provenance.fileName && (
                <div className="flex justify-between truncate">
                  <span>Evidence File:</span>
                  <span className="font-mono text-foreground truncate max-w-[200px]" title={provenance.fileName}>
                    {provenance.fileName}
                  </span>
                </div>
              )}
              {provenance.sha256Hash && (
                <div className="flex items-center justify-between gap-1">
                  <span>SHA-256:</span>
                  <div className="flex items-center gap-1 font-mono text-[10px] text-foreground">
                    <span>{provenance.sha256Hash.slice(0, 10)}...{provenance.sha256Hash.slice(-8)}</span>
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={handleCopyHash} title="Copy hash">
                      {copiedHash ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </Button>
                  </div>
                </div>
              )}
              {provenance.ledgerTxId && (
                <div className="flex justify-between items-center text-[10px]">
                  <span>Ledger TX:</span>
                  <span className="font-mono text-primary truncate max-w-[180px]">{provenance.ledgerTxId}</span>
                </div>
              )}
              {provenance.confidenceScore != null && (
                <div className="flex items-center justify-between">
                  <span>Extraction Confidence:</span>
                  <span className="font-mono font-semibold text-foreground">
                    {Math.round(provenance.confidenceScore * 100)}%
                  </span>
                </div>
              )}
              {provenance.extractedBy && (
                <div className="flex justify-between">
                  <span>Extracted By:</span>
                  <span className="text-foreground">{provenance.extractedBy}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-between pt-2 border-t gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5 flex-1" onClick={handleFilterWindow}>
            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
            Filter Window
          </Button>
          <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5 flex-1" onClick={handleFocusGraph}>
            <Share2 className="w-3.5 h-3.5 text-muted-foreground" />
            Graph Focus
          </Button>
          {event.location && (
            <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5 flex-1" onClick={handleLocateMap}>
              <Compass className="w-3.5 h-3.5 text-muted-foreground" />
              Locate Map
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
