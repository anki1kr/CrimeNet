"use client";

import React, { useState } from 'react';
import { GraphEngine } from '@/features/graph/components/engine/graph-engine';
import { GraphNavigation } from '@/features/graph/components/navigation/graph-navigation';
import { TimeSlider } from '@/features/graph/components/time/time-slider';
import { GraphFilters } from '@/features/graph/components/filters/graph-filters';
import { GraphInspector } from '@/features/graph/components/inspector/graph-inspector';
import { GraphAnalytics } from '@/features/graph/components/analytics/graph-analytics';

export default function KnowledgeGraphStudio({ params }: { params: { caseId: string } }) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  
  return (
    <div className="flex h-[calc(100vh-64px)] w-full overflow-hidden bg-background">
      {/* Left Sidebar: Navigation & Filters */}
      <div className="w-80 flex flex-col border-r bg-card z-10 shadow-sm relative">
        <GraphNavigation />
        <div className="flex-1 overflow-y-auto">
          <GraphFilters />
        </div>
      </div>

      {/* Main Canvas Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden bg-muted/50">
        <div className="absolute top-4 left-4 z-10">
          <GraphAnalytics />
        </div>
        
        <div className="flex-1 relative">
          <GraphEngine />
        </div>

        {/* Time Slider overlay at bottom */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 w-full max-w-3xl px-4">
          <TimeSlider />
        </div>
      </div>

      {/* Right Sidebar: Inspector */}
      <div className="w-[400px] border-l bg-card z-10 shadow-sm overflow-y-auto">
        <GraphInspector />
      </div>
    </div>
  );
}
