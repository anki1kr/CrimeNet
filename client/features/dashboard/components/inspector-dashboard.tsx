'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { DashboardSummary } from '../api/use-dashboard-summary';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { 
  Briefcase, 
  FileText, 
  CheckSquare, 
  Key, 
  AlertCircle, 
  Clock, 
  UserCheck, 
  Layers 
} from 'lucide-react';

export interface InspectorDashboardProps {
  data: DashboardSummary;
}

export function InspectorDashboard({ data }: InspectorDashboardProps) {
  const router = useRouter();
  if (data.role !== 'INSPECTOR') return null;

  const { 
    openCases, 
    evidencePipeline, 
    accessRequests, 
    reviewTasks, 
    groupNotices, 
    lastUpdated 
  } = data;

  const isEmpty = openCases.length === 0;

  if (isEmpty) {
    return (
      <EmptyState 
        icon={<Briefcase className="h-12 w-12" />}
        title="No Active Cases"
        description="You do not have any open investigation cases assigned to you."
        actionLabel="Create New Case"
        onAction={() => router.push('/cases/new')}
      />
    );
  }

  const totalReviewTasks = reviewTasks.entityResolution + reviewTasks.faceCandidates;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Investigator Workspace</h2>
          <p className="text-sm text-foreground/60">Active case assignments, evidence processing, and review queues</p>
        </div>
        <span className="text-xs text-foreground/50">
          Last updated: {new Date(lastUpdated).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Active Cases"
          value={openCases.length.toString()}
          trend={{ value: openCases.length, label: 'assigned', isPositive: true }}
          icon={<Briefcase className="h-4 w-4" />}
        />
        <StatCard 
          title="Processing Evidence"
          value={evidencePipeline.processing.toString()}
          trend={evidencePipeline.failed > 0 
            ? { value: evidencePipeline.failed, label: 'failed items', isPositive: false } 
            : { value: evidencePipeline.needsReview, label: 'needs review', isPositive: true }}
          icon={<FileText className="h-4 w-4" />}
        />
        <StatCard 
          title="Review Tasks"
          value={totalReviewTasks.toString()}
          trend={{ value: reviewTasks.entityResolution, label: 'entities', isPositive: true }}
          icon={<CheckSquare className="h-4 w-4" />}
        />
        <StatCard 
          title="Access Requests"
          value={accessRequests.length.toString()}
          trend={{ value: accessRequests.length, label: 'pending', isPositive: accessRequests.length === 0 }}
          icon={<Key className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Open Cases List */}
        <div className="lg:col-span-2 rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" />
              Assigned Open Cases
            </h3>
            <span className="text-xs text-foreground/50 font-medium">{openCases.length} total</span>
          </div>

          <div className="space-y-3">
            {openCases.map((c) => {
              const updatedAtIST = new Date(c.updatedAt).toLocaleDateString('en-IN', { 
                timeZone: 'Asia/Kolkata',
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              });

              return (
                <div 
                  key={c.id} 
                  className="p-4 rounded-md border border-foreground/5 bg-foreground/[0.02] hover:bg-foreground/[0.04] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-foreground">{c.title}</h4>
                    <p className="text-xs text-foreground/50">Last active: {updatedAtIST}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs font-medium text-foreground/70">Evidence Readiness</span>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="w-24 h-2 bg-foreground/10 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${c.evidenceReadiness >= 80 ? 'bg-attention' : c.evidenceReadiness >= 40 ? 'bg-amber-500' : 'bg-threat'}`}
                            style={{ width: `${Math.min(100, Math.max(0, c.evidenceReadiness))}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-medium text-foreground">{c.evidenceReadiness}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar: Pipeline & Tasks */}
        <div className="space-y-6">
          {/* Evidence Pipeline */}
          <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Evidence Status
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Processing:</span>
                <span className="font-semibold text-foreground">{evidencePipeline.processing}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Needs Review:</span>
                <span className="font-semibold text-amber-500">{evidencePipeline.needsReview}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-foreground/70">Failed Ingests:</span>
                <span className={`font-semibold ${evidencePipeline.failed > 0 ? 'text-threat' : 'text-attention'}`}>
                  {evidencePipeline.failed}
                </span>
              </div>
            </div>
          </div>

          {/* Review Tasks */}
          <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-4">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Pending Review Tasks
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center py-1 border-b border-foreground/5">
                <span className="text-foreground/70">Entity Resolution:</span>
                <span className="font-semibold text-foreground">{reviewTasks.entityResolution}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-foreground/70">Face Candidates:</span>
                <span className="font-semibold text-foreground">{reviewTasks.faceCandidates}</span>
              </div>
            </div>
          </div>

          {/* Group Notices */}
          {groupNotices.length > 0 && (
            <div className="rounded-lg border border-foreground/10 bg-background/50 p-5 space-y-3">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                Cross-Scope Notices
              </h3>
              <div className="space-y-2">
                {groupNotices.map((n) => (
                  <div key={n.id} className="text-xs p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-foreground/80">
                    <p className="font-medium text-foreground">{n.message}</p>
                    <p className="text-[10px] text-foreground/50 mt-1">
                      {new Date(n.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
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
