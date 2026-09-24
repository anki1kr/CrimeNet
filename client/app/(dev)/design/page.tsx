import { StatCard } from "@/components/sentinel/core/stat-card";
import { StatusPill } from "@/components/sentinel/core/status-pill";
import { RiskChip } from "@/components/sentinel/core/risk-chip";
import { ClassificationBadge } from "@/components/sentinel/core/classification-badge";
import { HashBadge } from "@/components/sentinel/core/hash-badge";
import { CustodyTimeline } from "@/components/sentinel/core/custody-timeline";
import { EmptyState } from "@/components/sentinel/core/empty-state";
import { FilterBar } from "@/components/sentinel/core/filter-bar";
import { DataTable } from "@/components/sentinel/core/data-table";
import { MaskedField } from "@/components/sentinel/core/masked-field";
import { AvatarStack } from "@/components/sentinel/core/avatar-stack";

export default function DesignSystemPage() {
  return (
    <div className="space-y-12 pb-24">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Sentinel Design System</h1>
        <p className="text-muted-foreground">High-density, dark-first operations console components.</p>
      </div>

      <section>
        <h2 className="text-xl font-bold mb-4 border-b border-border pb-2">Status & Risk</h2>
        <div className="flex gap-4 flex-wrap items-center">
          <StatusPill status="ACTIVE" />
          <StatusPill status="PENDING" variant="attention" />
          <RiskChip level="HIGH" />
          <ClassificationBadge level="SENSITIVE" />
          <ClassificationBadge level="RESTRICTED" />
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4 border-b border-border pb-2">Data Integrity</h2>
        <div className="flex gap-4 flex-col items-start">
          <HashBadge hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" />
          <MaskedField value="Jane Doe (Witness)" />
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4 border-b border-border pb-2">Visualizations</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Active Warrants" value={142} trend={+12} />
          <StatCard title="Flagged Communications" value={840} trend={-5} />
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4 border-b border-border pb-2">Complex Structures</h2>
        <div className="space-y-8">
          <AvatarStack urls={["", "", ""]} max={3} />
          <FilterBar />
          <div className="h-64 border border-border rounded-md">
            {/* DataTable Placeholder */}
            <DataTable 
              columns={[{ header: "ID", accessorKey: "id" }]} 
              data={[{ id: "1" }]} 
            />
          </div>
          <CustodyTimeline events={[{ date: "Today", title: "Evidence logged", description: "Hash verified" }]} />
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4 border-b border-border pb-2">Empty States</h2>
        <EmptyState title="No warrants found" description="Adjust your filters or create a new request." />
      </section>
    </div>
  );
}
