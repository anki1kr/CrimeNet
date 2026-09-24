"use client";

import { useDashboardSummary } from '@/features/dashboard/api/use-dashboard-summary';
import { InspectorDashboard } from '@/features/dashboard/components/inspector-dashboard';
import { SupervisorDashboard } from '@/features/dashboard/components/supervisor-dashboard';
import { AuditDashboard } from '@/features/dashboard/components/audit-dashboard';
import { AdminDashboard } from '@/features/dashboard/components/admin-dashboard';

export default function HomePage() {
  const { data, isLoading, error } = useDashboardSummary('me');

  if (isLoading) {
    return (
      <div className="p-8 space-y-6 animate-pulse">
        <div className="h-8 bg-foreground/10 rounded w-1/4"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-32 bg-foreground/10 rounded"></div>
          <div className="h-32 bg-foreground/10 rounded"></div>
          <div className="h-32 bg-foreground/10 rounded"></div>
          <div className="h-32 bg-foreground/10 rounded"></div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <div className="bg-threat/10 border border-threat text-threat p-4 rounded-lg">
          Failed to load dashboard.
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {data.role === 'INSPECTOR' && <InspectorDashboard data={data} />}
      {data.role === 'SUPERVISOR' && <SupervisorDashboard data={data} />}
      {data.role === 'AUDIT_LOGGER' && <AuditDashboard data={data} />}
      {data.role === 'ADMIN' && <AdminDashboard data={data} />}
    </div>
  );
}
