'use client';

import { Info, Activity, ShieldAlert, GitCommit } from 'lucide-react';

export function ExplainabilityPanel({ insight }: { insight: any }) {
  if (!insight) return null;

  return (
    <div className="p-4 space-y-6">
      <div className="border-b pb-4">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          {insight.type === 'centrality' && <Activity className="w-5 h-5 text-blue-500" />}
          {insight.type === 'anomaly' && <ShieldAlert className="w-5 h-5 text-red-500" />}
          {insight.type === 'prediction' && <GitCommit className="w-5 h-5 text-purple-500" />}
          {insight.type === 'reliability' && <Info className="w-5 h-5 text-green-500" />}
          AI Insight
        </h3>
      </div>

      {insight.explanation && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-1">
            <Info className="w-4 h-4" /> Explanation
          </h4>
          <p className="text-sm leading-relaxed bg-muted/30 p-3 rounded-md border border-muted">
            {insight.explanation}
          </p>
        </div>
      )}

      {insight.communityExplanation && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground">Community Structure</h4>
          <p className="text-sm leading-relaxed bg-muted/30 p-3 rounded-md border border-muted">
            {insight.communityExplanation}
          </p>
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-sm font-medium text-muted-foreground">Raw Metrics</h4>
        <div className="bg-muted p-3 rounded-md text-xs font-mono space-y-1">
          {Object.entries(insight.data || {}).map(([key, val]) => (
            <div key={key} className="flex justify-between">
              <span className="text-muted-foreground">{key}:</span>
              <span className="truncate max-w-[150px]" title={String(val)}>
                {typeof val === 'number' ? val.toFixed(3) : String(val)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
