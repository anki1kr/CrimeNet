import React from 'react';
import type { DashboardSummary } from '../api/use-dashboard-summary';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Activity, 
  Lock, 
  CheckCircle2 
} from 'lucide-react';

export interface AuditDashboardProps {
  data: DashboardSummary;
}

export function AuditDashboard({ data }: AuditDashboardProps) {
  if (data.role !== 'AUDIT_LOGGER') return null;

  const { 
    securityPosture, 
    alertsBySeverity, 
    tripwireHits, 
    reviewQueueCompletion, 
    breakGlassUses, 
    lastUpdated 
  } = data;

  const totalAlerts = 
    alertsBySeverity.critical + 
    alertsBySeverity.high + 
    alertsBySeverity.medium + 
    alertsBySeverity.low;

  const isEmpty = totalAlerts === 0 && tripwireHits === 0;

  if (isEmpty) {
    return (
      <EmptyState 
        icon={<ShieldCheck className="h-12 w-12" />}
        title="No Security Alerts"
        description="The audit log is clear. All hash chains are verified and no security alerts or tripwires have been triggered."
        actionLabel="Verify Ledger Integrity"
      />
    );
  }

  const lastVerifiedDate = new Date(securityPosture.lastVerified).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const lastCheckpointDate = new Date(securityPosture.lastExternalCheckpoint).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Audit & Security Posture</h2>
          <p className="text-sm text-foreground/60">Immutable ledger verification, break-glass monitoring, and tripwires</p>
        </div>
        <span className="text-xs text-foreground/50">
          Last updated: {new Date(lastUpdated).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Active Alerts"
          value={totalAlerts.toString()}
          trend={alertsBySeverity.critical > 0 
            ? { value: alertsBySeverity.critical, label: 'critical alerts', isPositive: false } 
            : { value: 0, label: 'critical alerts', isPositive: true }}
          icon={<ShieldAlert className="h-4 w-4" />}
        />
        <StatCard 
          title="Chain Integrity"
          value={securityPosture.auditChainIntact ? 'Verified' : 'Compromised'}
          trend={{ 
            value: securityPosture.auditChainIntact ? 100 : 0, 
            label: securityPosture.auditChainIntact ? 'intact' : 'broken', 
            isPositive: securityPosture.auditChainIntact 
          }}
          icon={securityPosture.auditChainIntact ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        />
        <StatCard 
          title="Tripwire Hits"
          value={tripwireHits.toString()}
          trend={{ value: tripwireHits, label: 'detected', isPositive: tripwireHits === 0 }}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard 
          title="Break Glass Events"
          value={breakGlassUses.toString()}
          trend={{ value: breakGlassUses, label: 'emergency uses', isPositive: breakGlassUses === 0 }}
          icon={<Lock className="h-4 w-4" />}
        />
      </div>

      {/* Severity Breakdown & Security Posture Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-threat" />
            Alerts by Severity
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-md bg-threat/10 border border-threat/20">
              <span className="text-xs uppercase text-threat font-bold">Critical</span>
              <p className="text-2xl font-bold text-threat mt-1">{alertsBySeverity.critical}</p>
            </div>
            <div className="p-3 rounded-md bg-orange-500/10 border border-orange-500/20">
              <span className="text-xs uppercase text-orange-500 font-bold">High</span>
              <p className="text-2xl font-bold text-orange-500 mt-1">{alertsBySeverity.high}</p>
            </div>
            <div className="p-3 rounded-md bg-yellow-500/10 border border-yellow-500/20">
              <span className="text-xs uppercase text-yellow-500 font-bold">Medium</span>
              <p className="text-2xl font-bold text-yellow-500 mt-1">{alertsBySeverity.medium}</p>
            </div>
            <div className="p-3 rounded-md bg-blue-500/10 border border-blue-500/20">
              <span className="text-xs uppercase text-blue-500 font-bold">Low</span>
              <p className="text-2xl font-bold text-blue-500 mt-1">{alertsBySeverity.low}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-attention" />
            Ledger & Security Posture
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center py-1 border-b border-foreground/5">
              <span className="text-foreground/70">Audit Chain Status:</span>
              <span className={`font-semibold ${securityPosture.auditChainIntact ? 'text-attention' : 'text-threat'}`}>
                {securityPosture.auditChainIntact ? 'INTACT & VERIFIED' : 'INTEGRITY BREACH'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-foreground/5">
              <span className="text-foreground/70">Last Verified (IST):</span>
              <span className="text-foreground font-mono text-xs">{lastVerifiedDate}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-foreground/5">
              <span className="text-foreground/70">External Checkpoint (IST):</span>
              <span className="text-foreground font-mono text-xs">{lastCheckpointDate}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-foreground/70">Review Queue Completion:</span>
              <span className="font-semibold text-foreground">{reviewQueueCompletion}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
