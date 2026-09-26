"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table as TableIcon, Kanban, Clock, Plus, RefreshCw } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { useSession } from "@/features/auth/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CustodyTimeline, TimelineEvent } from "@/components/sentinel/core/custody-timeline";
import { CasesFilters, CaseFilterState, SavedViewId } from "./cases-filters";
import { CasesTable, CaseRecord } from "./cases-table";
import { CasesBoard, BoardStatus } from "./cases-board";
import { CasesEmptyState } from "./empty-state";

export type WorkbenchViewMode = "table" | "board" | "timeline";

export interface CasesWorkbenchProps {
  initialCases?: CaseRecord[];
  className?: string;
}

const DEFAULT_FILTERS: CaseFilterState = {
  savedView: "all",
  search: "",
  status: "ALL",
  classification: "ALL",
  staleDays: 30,
};

export const CasesWorkbench: React.FC<CasesWorkbenchProps> = ({
  initialCases,
  className = "",
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [viewMode, setViewMode] = useState<WorkbenchViewMode>("table");
  const [filters, setFilters] = useState<CaseFilterState>(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { data: fetchedData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["cases"],
    queryFn: async () => {
      const res = await apiClient.GET("/api/cases", { params: { query: {} } });
      if (res.error) throw res.error;
      return res.data?.data || [];
    },
    enabled: !initialCases,
  });

  const rawCases: CaseRecord[] = useMemo(() => {
    if (initialCases) return initialCases;
    const items = (fetchedData as any)?.data || fetchedData || [];
    return Array.isArray(items) ? items : [];
  }, [initialCases, fetchedData]);

  const userStationId = (session?.user as any)?.policeStationId;
  const currentUserId = (session?.user as any)?.id;

  // Filter cases based on active filter state and saved views
  const filteredCases = useMemo(() => {
    return rawCases.filter((c) => {
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase();
        const matches = [c.firNumber, c.title, c.narrative, (c as any).offenseType].some(
          (field) => field?.toLowerCase().includes(q)
        );
        if (!matches) return false;
      }
      if (filters.status !== "ALL" && c.status !== filters.status) return false;
      if (filters.classification !== "ALL" && c.classification !== filters.classification) return false;

      if (filters.savedView === "my_cases") {
        const isAssigned = c.assignedTo?.some((u) => u.id === currentUserId) || c.owner?.id === currentUserId;
        if (!isAssigned) return false;
      } else if (filters.savedView === "my_station") {
        if (userStationId && c.policeStationId !== userStationId) return false;
      } else if (filters.savedView === "needs_review") {
        if (!c.legalHold && c.status !== "OPEN" && (c.evidenceReadiness ?? 50) >= 40) return false;
      } else if (filters.savedView === "stale") {
        const updated = new Date(c.updatedAt || c.createdAt).getTime();
        if (updated > Date.now() - filters.staleDays * 86400000) return false;
      } else if (filters.savedView === "high_severity") {
        const s = (c.severity || c.priority || "").toUpperCase();
        if (s !== "CRITICAL" && s !== "HIGH") return false;
      } else if (filters.savedView === "restricted") {
        if (c.classification !== "RESTRICTED") return false;
      }
      return true;
    });
  }, [rawCases, filters, currentUserId, userStationId]);

  // Compute counts for saved view badges
  const viewCounts = useMemo<Partial<Record<SavedViewId, number>>>(() => {
    const counts: Partial<Record<SavedViewId, number>> = {
      all: rawCases.length,
      my_cases: 0,
      my_station: 0,
      needs_review: 0,
      stale: 0,
      high_severity: 0,
      restricted: 0,
    };
    const staleTime = Date.now() - 30 * 86400000;
    rawCases.forEach((c) => {
      if (c.assignedTo?.some((u) => u.id === currentUserId) || c.owner?.id === currentUserId) counts.my_cases! += 1;
      if (userStationId && c.policeStationId === userStationId) counts.my_station! += 1;
      if (c.legalHold || c.status === "OPEN" || (c.evidenceReadiness ?? 50) < 40) counts.needs_review! += 1;
      if (new Date(c.updatedAt || c.createdAt).getTime() <= staleTime) counts.stale! += 1;
      const s = (c.severity || c.priority || "").toUpperCase();
      if (s === "CRITICAL" || s === "HIGH") counts.high_severity! += 1;
      if (c.classification === "RESTRICTED") counts.restricted! += 1;
    });
    return counts;
  }, [rawCases, currentUserId, userStationId]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(
    (selectAll: boolean) => {
      setSelectedIds(selectAll ? new Set(filteredCases.map((c) => c.id)) : new Set());
    },
    [filteredCases]
  );

  const updateStatusMutation = useMutation({
    mutationFn: async ({ caseId, status }: { caseId: string; status: string }) => {
      const res = await apiClient.PATCH('/api/cases/{caseId}', { params: { path: { caseId } }, body: { status } });
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cases"] }),
  });

  const handleStatusChange = (caseId: string, newStatus: BoardStatus) => {
    updateStatusMutation.mutate({ caseId, status: newStatus });
  };

  const handleBulkStatusUpdate = (ids: string[], newStatus: string) => {
    Promise.all(ids.map((id) => updateStatusMutation.mutateAsync({ caseId: id, status: newStatus })))
      .then(() => setSelectedIds(new Set()))
      .catch((err) => console.error("Bulk status update failed", err));
  };

  const timelineEvents = useMemo<TimelineEvent[]>(() => {
    const sorted = [...filteredCases].sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
    return sorted.map((c) => ({
      id: c.id,
      timestamp: new Date(c.updatedAt || c.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
      action: `FIR ${c.firNumber || c.id} — Status: ${c.status}`,
      actor: c.owner?.name || (c as any).policeStation?.name || "Investigating Officer",
      details: `${c.classification} Classification • ${c.title || "General Offence"} — ${c.narrative || c.title || "No notes"}`,
    }));
  }, [filteredCases]);

  return (
    <div className={`flex flex-col gap-5 w-full ${className}`}>
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-1 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Cases Workbench</h1>
            <Badge variant="outline" className="font-mono text-xs">{filteredCases.length} Active</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Operational investigation repository with BNS tagging, CDR linkages, and evidentiary readiness.
          </p>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
          <div className="inline-flex items-center p-0.5 rounded-lg border border-border bg-muted/60">
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === "table" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              onClick={() => setViewMode("board")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === "board" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              onClick={() => setViewMode("timeline")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === "timeline" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
          </div>

          <Button variant="outline" size="icon-sm" onClick={() => refetch()} disabled={isFetching} title="Refresh cases">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
          </Button>

          <Button size="sm" onClick={() => router.push("/cases/new")} className="flex items-center gap-1.5 px-3 h-8 text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>New Case</span>
          </Button>
        </div>
      </div>

      <CasesFilters filters={filters} onChange={setFilters} onReset={() => setFilters(DEFAULT_FILTERS)} counts={viewCounts} />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 text-muted-foreground gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-primary" />
          <span className="text-xs font-mono">Loading cases repository...</span>
        </div>
      ) : rawCases.length === 0 ? (
        <CasesEmptyState type="onboarding" onCreateCase={() => router.push("/cases/new")} onResetFilters={() => setFilters(DEFAULT_FILTERS)} />
      ) : filteredCases.length === 0 ? (
        <CasesEmptyState type="no-filter-match" searchQuery={filters.search} onResetFilters={() => setFilters(DEFAULT_FILTERS)} />
      ) : (
        <div className="w-full">
          {viewMode === "table" && (
            <CasesTable
              data={filteredCases}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
              onCaseClick={(c) => router.push(`/cases/${c.id}`)}
              onBulkStatusUpdate={handleBulkStatusUpdate}
              onBulkExport={(ids) => router.push(`/cases/export?ids=${ids.join(",")}`)}
            />
          )}

          {viewMode === "board" && (
            <CasesBoard
              cases={filteredCases}
              onCaseClick={(c) => router.push(`/cases/${c.id}`)}
              onStatusChange={handleStatusChange}
            />
          )}

          {viewMode === "timeline" && (
            <div className="p-4 rounded-xl border border-border bg-card/40">
              <div className="max-w-3xl mx-auto py-4">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Chronological Case Activity Stream</h3>
                  <span className="text-xs font-mono text-muted-foreground">{timelineEvents.length} events</span>
                </div>
                <CustodyTimeline events={timelineEvents} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CasesWorkbench;
