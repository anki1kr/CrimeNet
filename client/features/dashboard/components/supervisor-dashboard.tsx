import React from 'react';
import type { DashboardSummary } from '../api/use-dashboard-summary';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { 
  ClipboardCheck, 
  FolderKanban, 
  FileDown, 
  ShieldCheck, 
  Users, 
  AlertTriangle, 
  Clock, 
  MapPin 
} from 'lucide-react';

export interface SupervisorDashboardProps {
  data: DashboardSummary;
}

export function SupervisorDashboard({ data }: SupervisorDashboardProps) {
  if (data.role !== 'SUPERVISOR') return null;

  const { 
    approvalsQueue, 
    teamCaseload, 
    exportsAwaiting, 
    warrantsAwaiting, 
    recentIncidents, 
    approvalQuality, 
    lastUpdated 
  } = data;

  const isEmpty = teamCaseload.active === 0 && approvalsQueue.length === 0;

  if (isEmpty) {
    return (
      <EmptyState 
        icon={<Users className="h-12 w-12" />}
        title="No Supervisory Actions"
        description="There are currently no pending approvals or active team cases requiring supervisory review."
        actionLabel="Review All Station Cases"
      />
    );
  }

  const urgentCount = approvalsQueue.filter(
    (a) => a.urgency === 'CRITICAL' || a.urgency === 'URGENT'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Supervisor Command Center</h2>
          <p className="text-sm text-foreground/60">Station approvals queue, team caseload distribution, and audit quality</p>
        </div>
        <span className="text-xs text-foreground/50">
          Last updated: {new Date(lastUpdated).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Pending Approvals"
          value={approvalsQueue.length.toString()}
          trend={urgentCount > 0 
            ? { value: urgentCount, label: 'urgent / critical', isPositive: false } 
            : undefined}
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
        <StatCard 
          title="Team Caseload"
          value={teamCaseload.active.toString()}
          trend={teamCaseload.stalled > 0 
            ? { value: teamCaseload.stalled, label: 'stalled cases', isPositive: false } 
            : undefined}
          icon={<FolderKanban className="h-4 w-4" />}
        />
        <StatCard 
          title="Exports Awaiting"
          value={exportsAwaiting.toString()}
          trend={{ value: warrantsAwaiting, label: 'warrants', isPositive: true }}
          icon={<FileDown className="h-4 w-4" />}
        />
        <StatCard 
          title="Approval Quality"
          value={`${approvalQuality.score}%`}
          trend={approvalQuality.trend !== 0 
            ? { value: approvalQuality.trend, label: 'trend pts', isPositive: approvalQuality.trend >= 0 } 
            : undefined}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Approvals Queue Table */}
        <div className="lg:col-span-2 rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              Pending Approvals Queue
            </h3>
            <span className="text-xs text-foreground/50 font-medium">{approvalsQueue.length} pending</span>
          </div>

          {approvalsQueue.length === 0 ? (
            <p className="text-sm text-foreground/50 py-4 text-center">No access or export approvals waiting.</p>
          ) : (
            <div className="space-y-3">
              {approvalsQueue.map((item) => {
                const deadlineIST = new Date(item.slaDeadline).toLocaleTimeString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                const urgencyStyles = {
                  CRITICAL: 'bg-threat/10 text-threat border-threat/20',
                  URGENT: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
                  ROUTINE: 'bg-foreground/10 text-foreground/70 border-foreground/10'
                }[item.urgency] || 'bg-foreground/10 text-foreground/70 border-foreground/10';

                return (
                  <div 
                    key={item.id}
                    className="p-4 rounded-md border border-foreground/5 bg-foreground/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{item.requester.name}</span>
                        <span className="text-xs text-foreground/50">({item.requester.role})</span>
                        {item.requester.station && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-foreground/5 text-foreground/60">
                            {item.requester.station}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-foreground/60">Request type: <span className="font-medium text-foreground">{item.type}</span></p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[10px] uppercase tracking-wider text-foreground/50 block">SLA Deadline</span>
                        <span className="text-xs font-mono font-medium text-foreground">{deadlineIST}</span>
                      </div>
                      <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${urgencyStyles}`}>
                        {item.urgency}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar: Caseload & Incidents */}
        <div className="space-y-6">
          <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-primary" />
              Caseload Health
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Active Cases:</span>
                <span className="font-semibold text-foreground">{teamCaseload.active}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Stalled (&gt;30d):</span>
                <span className={`font-semibold ${teamCaseload.stalled > 0 ? 'text-amber-500' : 'text-attention'}`}>
                  {teamCaseload.stalled}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Avg Case Age:</span>
                <span className="font-semibold text-foreground">{teamCaseload.avgAgeDays} days</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-foreground/70">Warrants Awaiting:</span>
                <span className="font-semibold text-foreground">{warrantsAwaiting}</span>
              </div>
            </div>
          </div>

          {recentIncidents.length > 0 && (
            <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-3">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                Recent Incidents
              </h3>
              <div className="space-y-2">
                {recentIncidents.map((inc) => (
                  <div key={inc.id} className="text-xs p-2.5 rounded bg-foreground/5 border border-foreground/10">
                    <p className="font-medium text-foreground">{inc.title}</p>
                    <p className="text-[10px] text-foreground/50 mt-1 font-mono">
                      Coord: {inc.lat.toFixed(4)}, {inc.lng.toFixed(4)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
