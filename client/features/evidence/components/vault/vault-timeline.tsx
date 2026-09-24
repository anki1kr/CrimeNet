"use client";

import React, { useMemo } from "react";
import { CustodyTimeline, TimelineEvent } from "@/components/sentinel/core/custody-timeline";
import { EvidenceItem } from "./vault-grid";
import { Card, CardContent } from "@/components/ui/card";

export interface VaultTimelineProps {
  data: EvidenceItem[];
  dateField?: "uploadedAt" | "occurredAt";
}

export const VaultTimeline: React.FC<VaultTimelineProps> = ({ 
  data, 
  dateField = "uploadedAt" 
}) => {
  const events = useMemo<TimelineEvent[]>(() => {
    // Sort items by chosen date field descending
    const sorted = [...data].sort(
      (a, b) => new Date(b[dateField]).getTime() - new Date(a[dateField]).getTime()
    );

    return sorted.map((item) => {
      const dateStr = new Date(item[dateField]).toLocaleString();
      const action = dateField === "uploadedAt" ? "Evidence Uploaded" : "Event Occurred";
      
      return {
        id: item.id,
        timestamp: dateStr,
        action: action,
        actor: "System / User", // Placeholder, since EvidenceItem doesn't have an uploader field yet
        details: `Evidence: ${item.title} [${item.classification}] - ${item.sourceType}`,
      };
    });
  }, [data, dateField]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center p-8 text-muted-foreground h-full">
        No evidence available for timeline view.
      </div>
    );
  }

  return (
    <div className="p-6 h-full overflow-y-auto">
      <Card className="max-w-2xl mx-auto shadow-none border-none bg-transparent">
        <CardContent className="pt-6">
          <CustodyTimeline events={events} />
        </CardContent>
      </Card>
    </div>
  );
};
