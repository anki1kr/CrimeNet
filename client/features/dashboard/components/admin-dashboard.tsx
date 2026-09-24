import React from 'react';
import { DashboardSummary } from '../api/use-dashboard-summary';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { Server, Users, ShieldAlert, ShieldCheck, Activity } from 'lucide-react';

interface AdminDashboardProps {
  data: DashboardSummary;
}

export function AdminDashboard({ data }: AdminDashboardProps) {
  if (data.role !== 'ADMIN') return null;

  const { users, invites, mfaAdoption, systemHealth, backupStatus, lastUpdated } = data;

  const isEmpty = users.total === 0;

  if (isEmpty) {
    return (
      <EmptyState 
        icon={<Server className="h-12 w-12" />}
        title="No System Data"
        description="The system has not been initialized with any active data."
        actionLabel="Initialize System"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">System Administration</h2>
        <span className="text-xs text-foreground/50">Last updated: {new Date(lastUpdated).toLocaleTimeString()}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Total Users"
          value={users.total.toString()}
          trend={{ value: users.activeToday, label: 'active today', isPositive: true }}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard 
          title="MFA Adoption"
          value={`${mfaAdoption}%`}
          trend={{ value: 1, label: 'from last week', isPositive: true }}
          icon={mfaAdoption > 90 ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
        />
        <StatCard 
          title="System Health"
          value={systemHealth.providerStatus}
          trend={{ value: systemHealth.queueDepth, label: 'in queue', isPositive: systemHealth.queueDepth === 0 }}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard 
          title="Last Backup"
          value={new Date(backupStatus.lastBackup).toLocaleDateString()}
          trend={{ value: backupStatus.status === 'SUCCESS' ? 100 : 0, label: backupStatus.status, isPositive: backupStatus.status === 'SUCCESS' }}
          icon={<Server className="h-4 w-4" />}
        />
      </div>

      {/* More detailed widgets can go here */}
    </div>
  );
}
