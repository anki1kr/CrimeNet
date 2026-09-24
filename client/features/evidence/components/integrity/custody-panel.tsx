import React from "react";
import { format } from "date-fns";
import { Upload, FileKey, Shield, Eye, Download, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { HashBadge } from "@/components/sentinel/core/hash-badge";

type CustodyEvent = {
  id: string;
  type: "upload" | "hash" | "anchor" | "view" | "download";
  timestamp: string;
  actor: string;
  details?: string;
  hash?: string;
};

interface CustodyPanelProps {
  evidenceId: string;
  events: CustodyEvent[];
}

const EVENT_ICONS = {
  upload: <Upload className="h-4 w-4 text-blue-500" />,
  hash: <FileKey className="h-4 w-4 text-purple-500" />,
  anchor: <Shield className="h-4 w-4 text-green-500" />,
  view: <Eye className="h-4 w-4 text-gray-500" />,
  download: <Download className="h-4 w-4 text-amber-500" />,
};

const EVENT_LABELS = {
  upload: "Uploaded to Platform",
  hash: "Cryptographic Hash Generated",
  anchor: "Anchored to Ledger",
  view: "Evidence Viewed",
  download: "Evidence Downloaded",
};

export function CustodyPanel({ evidenceId, events }: CustodyPanelProps) {
  // Sort events newest first
  const sortedEvents = [...events].sort((a, b) => 
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-muted-foreground" />
          <CardTitle>Chain of Custody</CardTitle>
        </div>
        <CardDescription>
          Immutable audit log for evidence ID: {evidenceId}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative border-l border-muted ml-3 space-y-6">
          {sortedEvents.map((event, index) => (
            <div key={event.id} className="relative pl-6">
              {/* Timeline dot/icon */}
              <div className="absolute -left-3 top-0.5 bg-background border border-muted rounded-full p-1">
                {EVENT_ICONS[event.type]}
              </div>
              
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {EVENT_LABELS[event.type]}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(event.timestamp), "PP p")}
                  </span>
                </div>
                
                <div className="text-sm text-muted-foreground">
                  by <span className="font-medium text-foreground">{event.actor}</span>
                </div>

                {event.details && (
                  <div className="text-xs text-muted-foreground mt-1">
                    {event.details}
                  </div>
                )}

                {event.hash && (
                  <div className="mt-2">
                    <HashBadge hash={event.hash} verified={event.type === "anchor"} />
                  </div>
                )}
              </div>
            </div>
          ))}

          {sortedEvents.length === 0 && (
            <div className="text-sm text-muted-foreground pl-4 py-2">
              No custody events recorded yet.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
