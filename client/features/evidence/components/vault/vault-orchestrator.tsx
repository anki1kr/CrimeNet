"use client";

import React, { useState, useMemo } from "react";
import { VaultGrid, EvidenceItem } from "./vault-grid";
import { VaultList } from "./vault-list";
import { VaultTimeline } from "./vault-timeline";
import { FilterBar, FilterChip } from "@/components/sentinel/core/filter-bar";
import { EmptyState } from "@/components/sentinel/core/empty-state";
import { LayoutGrid, List, Clock, FolderOpen, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface VaultOrchestratorProps {
  data: EvidenceItem[];
  isLoading?: boolean;
}

type ViewMode = "GRID" | "LIST" | "TIMELINE";

export const VaultOrchestrator: React.FC<VaultOrchestratorProps> = ({ data, isLoading }) => {
  const [viewMode, setViewMode] = useState<ViewMode>("GRID");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<FilterChip[]>([]);

  // Derived filtered data
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      // Very basic mock filter matching (real app would match field values)
      if (filters.length === 0) return true;
      return filters.every(f => 
        item.title.toLowerCase().includes(f.value.toLowerCase()) || 
        item.sourceType === f.value || 
        item.classification === f.value
      );
    });
  }, [data, filters]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = (selectAll: boolean) => {
    if (selectAll) {
      setSelectedIds(new Set(filteredData.map(d => d.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const removeFilter = (id: string) => {
    setFilters(prev => prev.filter(f => f.id !== id));
  };

  const clearAllFilters = () => {
    setFilters([]);
  };

  return (
    <div className="flex flex-col h-full bg-background rounded-lg border shadow-sm overflow-hidden">
      {/* Header / Toolbar */}
      <div className="flex flex-col gap-3 p-4 border-b bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-primary" />
              Evidence Vault
            </h2>
            <span className="bg-muted text-muted-foreground text-xs px-2 py-0.5 rounded-full">
              {filteredData.length} Items
            </span>
          </div>

          {/* View Toggles & Actions */}
          <div className="flex items-center gap-3">
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2 mr-2">
                <span className="text-sm font-medium text-muted-foreground mr-2">
                  {selectedIds.size} Selected
                </span>
                <Button variant="outline" size="sm" className="gap-2">
                  <Download className="w-4 h-4" /> Export
                </Button>
                <Button size="sm" className="gap-2">
                  <Plus className="w-4 h-4" /> Add to Cart
                </Button>
              </div>
            )}
            
            <div className="flex items-center bg-muted/50 p-1 rounded-md border">
              <Button 
                variant={viewMode === "GRID" ? "secondary" : "ghost"} 
                size="icon" 
                className={`w-8 h-8 ${viewMode === "GRID" ? "shadow-sm" : ""}`}
                onClick={() => setViewMode("GRID")}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
              <Button 
                variant={viewMode === "LIST" ? "secondary" : "ghost"} 
                size="icon" 
                className={`w-8 h-8 ${viewMode === "LIST" ? "shadow-sm" : ""}`}
                onClick={() => setViewMode("LIST")}
                title="List View"
              >
                <List className="w-4 h-4" />
              </Button>
              <Button 
                variant={viewMode === "TIMELINE" ? "secondary" : "ghost"} 
                size="icon" 
                className={`w-8 h-8 ${viewMode === "TIMELINE" ? "shadow-sm" : ""}`}
                onClick={() => setViewMode("TIMELINE")}
                title="Timeline View"
              >
                <Clock className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {filters.length > 0 && (
          <FilterBar 
            filters={filters} 
            onRemoveFilter={removeFilter} 
            onClearAll={clearAllFilters} 
          />
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative bg-muted/10">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <EmptyState 
              title="No Evidence Found" 
              description="There are no items matching your current filters or this case has no evidence yet."
              actionLabel={filters.length > 0 ? "Clear Filters" : undefined}
              onAction={clearAllFilters}
            />
          </div>
        ) : (
          <div className="h-full overflow-y-auto">
            {viewMode === "GRID" && (
              <VaultGrid 
                data={filteredData} 
                selectedIds={selectedIds} 
                onToggleSelect={handleToggleSelect} 
              />
            )}
            {viewMode === "LIST" && (
              <VaultList 
                data={filteredData} 
                selectedIds={selectedIds} 
                onToggleSelect={handleToggleSelect} 
                onSelectAll={handleSelectAll}
              />
            )}
            {viewMode === "TIMELINE" && (
              <VaultTimeline data={filteredData} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
