// @ts-nocheck
"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Lock, ArrowUpRight, Download, Shield } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/sentinel/core/data-table";
import { ClassificationBadge } from "@/components/sentinel/core/classification-badge";
import { StatusPill, StatusVariant } from "@/components/sentinel/core/status-pill";
import { RiskChip, RiskLevel } from "@/components/sentinel/core/risk-chip";
import { AvatarStack, SubjectAvatar } from "@/components/sentinel/core/avatar-stack";
import { useSession } from "@/features/auth/lib/auth-client";

export interface CaseRecord {
  id: string;
  firNumber: string;
  firYear?: number;
  title?: string;
  narrative?: string;
  status: "OPEN" | "UNDER_INVESTIGATION" | "CLOSED" | "ARCHIVED";
  classification: "ROUTINE" | "SENSITIVE" | "RESTRICTED";
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  priority?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  evidenceReadiness?: number;
  policeStationId?: string;
  legalHold?: boolean;
  assignedTo?: Array<{ id: string; name: string; initials: string; imageUrl?: string }>;
  owner?: { id: string; name: string; initials: string; imageUrl?: string };
  updatedAt: string;
  createdAt: string;
}

export interface CasesTableProps {
  data: CaseRecord[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: (selectAll: boolean) => void;
  onCaseClick?: (caseItem: CaseRecord) => void;
  onBulkStatusUpdate?: (ids: string[], newStatus: string) => void;
  onBulkClassificationUpdate?: (ids: string[], newClassification: string) => void;
  onBulkExport?: (ids: string[]) => void;
  className?: string;
}

function mapStatusToPill(status: string): { variant: StatusVariant; label: string } {
  const map: Record<string, { variant: StatusVariant; label: string }> = {
    OPEN: { variant: "info", label: "Open" },
    UNDER_INVESTIGATION: { variant: "warning", label: "Investigating" },
    CLOSED: { variant: "success", label: "Closed" },
    ARCHIVED: { variant: "info", label: "Archived" },
  };
  return map[status] || { variant: "info", label: status || "Unknown" };
}

function mapSeverityToRisk(severity?: string): RiskLevel {
  const s = severity?.toLowerCase();
  if (s === "critical" || s === "high" || s === "medium") return s as RiskLevel;
  return "low";
}

function formatRelative(dateStr?: string): string {
  if (!dateStr) return "—";
  const diffHrs = Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60));
  if (diffHrs < 1) return "Just now";
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return diffDays < 30 ? `${diffDays}d ago` : new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const CasesTable: React.FC<CasesTableProps> = ({
  data,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onCaseClick,
  onBulkStatusUpdate,
  onBulkClassificationUpdate,
  onBulkExport,
  className = "",
}) => {
  const router = useRouter();
  const { data: session } = useSession();
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  const canPerformBulk = ["SUPERVISOR", "INSPECTOR", "ADMIN"].includes((session?.user as any)?.role);

  const handleRowClick = useCallback(
    (item: CaseRecord) => {
      onCaseClick ? onCaseClick(item) : router.push(`/cases/${item.id}`);
    },
    [onCaseClick, router]
  );

  // Keyboard navigation & selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        setFocusedIndex((prev) => (data.length ? (prev + 1) % data.length : -1));
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        setFocusedIndex((prev) => (data.length ? (prev - 1 + data.length) % data.length : -1));
      } else if (e.key === "x" || e.key === " ") {
        if (focusedIndex >= 0 && focusedIndex < data.length) {
          e.preventDefault();
          onToggleSelect(data[focusedIndex].id);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === "a") {
        e.preventDefault();
        onSelectAll(selectedIds.size !== data.length);
      } else if (e.key === "Escape") {
        onSelectAll(false);
      } else if (e.key === "Enter" && focusedIndex >= 0 && focusedIndex < data.length) {
        e.preventDefault();
        handleRowClick(data[focusedIndex]);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [data, focusedIndex, onToggleSelect, onSelectAll, selectedIds.size, handleRowClick]);

  const columns = useMemo<any[]>(() => [
    {
      id: "select",
      header: () => (
        <Checkbox
          checked={data.length > 0 && selectedIds.size === data.length}
          onCheckedChange={(val) => onSelectAll(!!val)}
          aria-label="Select all cases"
        />
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={selectedIds.has(row.original.id)}
            onCheckedChange={() => onToggleSelect(row.original.id)}
            aria-label="Select case"
            className={data.indexOf(row.original) === focusedIndex ? "ring-2 ring-primary" : ""}
          />
        </div>
      ),
    },
    {
      accessorKey: "firNumber",
      header: "Case / FIR #",
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="flex flex-col min-w-[160px] max-w-[260px]">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <span className="truncate">{c.firNumber || c.id}</span>
              {c.classification === "RESTRICTED" && <Lock className="w-3.5 h-3.5 text-threat" title="Restricted" />}
              {c.classification === "SENSITIVE" && <Shield className="w-3.5 h-3.5 text-attention" title="Sensitive" />}
              {c.legalHold && <Badge variant="destructive" className="text-[9px] py-0 px-1">Hold</Badge>}
            </div>
            <span className="text-xs text-muted-foreground truncate">{c.title || c.narrative || "No summary recorded"}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "classification",
      header: "Classification",
      cell: ({ row }) => <ClassificationBadge level={row.original.classification || "ROUTINE"} />,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const { variant, label } = mapStatusToPill(row.original.status);
        return <StatusPill status={variant} label={label} />;
      },
    },
    {
      accessorKey: "severity",
      header: "Severity",
      cell: ({ row }) => <RiskChip level={mapSeverityToRisk(row.original.severity || row.original.priority)} />,
    },
    {
      id: "readiness",
      header: "Readiness",
      cell: ({ row }) => {
        const pct = Math.min(100, Math.max(0, row.original.evidenceReadiness ?? 45));
        const color = pct >= 75 ? "bg-verified" : pct >= 40 ? "bg-attention" : "bg-threat";
        return (
          <div className="flex flex-col gap-1 w-24">
            <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
              <span>Readiness</span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </div>
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      id: "assignees",
      header: "Assigned",
      cell: ({ row }) => {
        const c = row.original;
        const subjects: SubjectAvatar[] = c.assignedTo?.map((u) => ({
          id: u.id,
          name: u.name,
          initials: u.initials || u.name?.slice(0, 2).toUpperCase() || "IO",
          imageUrl: u.imageUrl,
        })) || (c.owner ? [{ id: c.owner.id, name: c.owner.name, initials: c.owner.initials || "IO" }] : [{ id: "ps", name: "Station", initials: "PS" }]);
        return <AvatarStack subjects={subjects} maxCount={3} />;
      },
    },
    {
      accessorKey: "updatedAt",
      header: "Last Activity",
      cell: ({ row }) => <span className="text-xs text-muted-foreground whitespace-nowrap">{formatRelative(row.original.updatedAt || row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon-xs" onClick={() => handleRowClick(row.original)} title="Open Case">
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ], [data, selectedIds, focusedIndex, onSelectAll, onToggleSelect, handleRowClick]);

  return (
    <div className={`flex flex-col gap-2 relative ${className}`}>
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between p-2.5 px-4 rounded-lg bg-card border border-primary/40 shadow-md">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs text-foreground font-mono">{selectedIds.size} selected</span>
            <Button variant="ghost" size="xs" onClick={() => onSelectAll(false)} className="text-xs text-muted-foreground">Clear</Button>
          </div>
          {canPerformBulk ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="xs" onClick={() => onBulkStatusUpdate?.(Array.from(selectedIds), "UNDER_INVESTIGATION")}>
                Investigate
              </Button>
              <Button variant="outline" size="xs" onClick={() => onBulkClassificationUpdate?.(Array.from(selectedIds), "RESTRICTED")} className="text-threat">
                <Lock className="w-3 h-3 mr-1" /> Restrict
              </Button>
              <Button variant="secondary" size="xs" onClick={() => onBulkExport?.(Array.from(selectedIds))}>
                <Download className="w-3 h-3 mr-1" /> Export
              </Button>
            </div>
          ) : (
            <span className="text-[11px] text-muted-foreground italic">Bulk actions restricted to supervisory role</span>
          )}
        </div>
      )}

      <DataTable data={data} columns={columns} onRowClick={handleRowClick} className="w-full shadow-xs" />

      <div className="flex items-center justify-between text-[11px] text-muted-foreground px-2 py-1 border-t border-border/40 font-mono">
        <div className="flex items-center gap-2.5">
          <span>[↑/↓ or j/k] Navigate</span>
          <span>[x / Space] Select</span>
          <span>[Enter] Open</span>
          <span>[Ctrl+A] Select All</span>
          <span>[Esc] Clear</span>
        </div>
        <span>Total: {data.length} records</span>
      </div>
    </div>
  );
};

export default CasesTable;
