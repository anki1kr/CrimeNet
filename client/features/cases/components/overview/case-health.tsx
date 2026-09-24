// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { 
  Activity, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Cpu, 
  ShieldCheck, 
  FileCheck, 
  RefreshCw, 
  AlertTriangle, 
  ListTodo,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { StatusPill, type StatusVariant } from '@/components/sentinel/core/status-pill';
import { RiskChip } from '@/components/sentinel/core/risk-chip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface CaseTaskItem {
  id: string;
  title: string;
  category: 'REVIEW' | 'FORENSICS' | 'EVIDENCE' | 'CDR_PIPELINE' | 'COMPLIANCE';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
  assignedTo?: string;
  dueInDays?: number;
  actionUrl?: string;
  actionLabel?: string;
}

export interface PipelineHealthStatus {
  service: string;
  status: 'OPERATIONAL' | 'DEGRADED' | 'FAILED' | 'IDLE';
  latencyMs: number;
  lastRun: string;
  details?: string;
}

export interface CaseHealthProps {
  caseId: string;
  openTasksCount?: number;
  pendingReviewsCount?: number;
  evidenceIntegrityScore?: number; // e.g. 100%
  tasks?: CaseTaskItem[];
  pipelineStatuses?: PipelineHealthStatus[];
  onActionClick?: (task: CaseTaskItem) => void;
  className?: string;
}

export function CaseHealth({
  caseId,
  openTasksCount = 4,
  pendingReviewsCount = 2,
  evidenceIntegrityScore = 100,
  tasks: initialTasks,
  pipelineStatuses: initialPipelines,
  onActionClick,
  className = '',
}: CaseHealthProps) {
  const [tasks, setTasks] = useState<CaseTaskItem[]>(
    initialTasks || [
      {
        id: 'task-1',
        title: 'Review Entity Merge: Suspect Rajesh Kumar & Raju Pehelwan',
        category: 'REVIEW',
        priority: 'HIGH',
        status: 'PENDING',
        assignedTo: 'Insp. Vikram Rathore',
        dueInDays: 1,
        actionLabel: 'Review Match',
      },
      {
        id: 'task-2',
        title: 'Verify Ed25519 Signatures for Exhibits EX-01 to EX-06',
        category: 'FORENSICS',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
        assignedTo: 'Forensic Desk',
        dueInDays: 2,
        actionLabel: 'Verify Vault',
      },
      {
        id: 'task-3',
        title: 'BNS s.72 Identity Unmask Approval: Simran Kaur',
        category: 'COMPLIANCE',
        priority: 'HIGH',
        status: 'PENDING',
        assignedTo: 'ACP Ananya Sharma',
        dueInDays: 0,
        actionLabel: 'Review Order',
      },
      {
        id: 'task-4',
        title: 'Execute Cross-CDR Tower Co-occurrence Clustering',
        category: 'CDR_PIPELINE',
        priority: 'LOW',
        status: 'PENDING',
        assignedTo: 'Analyst Cell',
        dueInDays: 4,
        actionLabel: 'Run Analysis',
      },
    ]
  );

  const pipelines: PipelineHealthStatus[] = initialPipelines || [
    {
      service: 'BSA Evidence Vault',
      status: 'OPERATIONAL',
      latencyMs: 42,
      lastRun: '2 mins ago',
      details: 'All 44 hashes intact on ledger',
    },
    {
      service: 'NER & Relation Extraction',
      status: 'OPERATIONAL',
      latencyMs: 110,
      lastRun: '15 mins ago',
      details: 'spaCy 3.7.4 + Transformer active',
    },
    {
      service: 'Face Vector Clustering',
      status: 'OPERATIONAL',
      latencyMs: 230,
      lastRun: '1 hour ago',
      details: 'InsightFace engine synched',
    },
    {
      service: 'Neo4j Graph Synchronization',
      status: 'OPERATIONAL',
      latencyMs: 18,
      lastRun: 'Just now',
      details: 'Graph schema v4 up-to-date',
    },
  ];

  const handleCompleteTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'COMPLETED' } : t))
    );
  };

  const getPriorityBadge = (priority: 'HIGH' | 'MEDIUM' | 'LOW') => {
    if (priority === 'HIGH') return <RiskChip level="critical" className="text-[10px] py-0.5" />;
    if (priority === 'MEDIUM') return <RiskChip level="medium" className="text-[10px] py-0.5" />;
    return <RiskChip level="low" className="text-[10px] py-0.5" />;
  };

  const getStatusVariant = (status: string): StatusVariant => {
    switch (status) {
      case 'COMPLETED':
        return 'success';
      case 'IN_PROGRESS':
        return 'warning';
      case 'BLOCKED':
        return 'error';
      default:
        return 'info';
    }
  };

  const getServiceStatusIndicator = (status: PipelineHealthStatus['status']) => {
    switch (status) {
      case 'OPERATIONAL':
        return <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />;
      case 'DEGRADED':
        return <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />;
      case 'FAILED':
        return <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />;
      default:
        return <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />;
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Open Tasks"
          value={tasks.filter((t) => t.status !== 'COMPLETED').length}
          trend={{ value: 2, label: 'due today', isPositive: false }}
          icon={<ListTodo className="w-4 h-4" />}
        />
        <StatCard
          title="Pending Reviews"
          value={pendingReviewsCount}
          trend={{ value: 0, label: 'awaiting IO', isPositive: true }}
          icon={<AlertCircle className="w-4 h-4" />}
        />
        <StatCard
          title="Evidence Integrity"
          value={`${evidenceIntegrityScore}%`}
          trend={{ value: 100, label: 'verified', isPositive: true }}
          icon={<ShieldCheck className="w-4 h-4 text-emerald-500" />}
        />
        <StatCard
          title="Pipeline Uptime"
          value="99.9%"
          trend={{ value: 4, label: 'services live', isPositive: true }}
          icon={<Activity className="w-4 h-4 text-primary" />}
        />
      </div>

      {/* Main Split: Tasks on top/left, Pipeline health below/right */}
      <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <div className="flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
              Action Items & Reviews
            </h3>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {tasks.filter((t) => t.status !== 'COMPLETED').length} Active Tasks
          </span>
        </div>

        {/* Task List */}
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`rounded-lg border p-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                task.status === 'COMPLETED'
                  ? 'bg-muted/10 border-border/30 opacity-60'
                  : 'bg-muted/30 border-border/60 hover:border-primary/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {getPriorityBadge(task.priority)}
                  <span className="font-medium text-xs text-foreground">
                    {task.title}
                  </span>
                  <StatusPill
                    status={getStatusVariant(task.status)}
                    label={task.status.replace(/_/g, ' ')}
                  />
                </div>

                <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
                  <span>Assigned: {task.assignedTo || 'Unassigned'}</span>
                  <span>•</span>
                  <span>Category: {task.category}</span>
                  {task.dueInDays !== undefined && (
                    <>
                      <span>•</span>
                      <span className={task.dueInDays <= 1 ? 'text-rose-500 font-semibold' : ''}>
                        {task.dueInDays === 0
                          ? 'Due Today'
                          : `Due in ${task.dueInDays}d`}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {task.status !== 'COMPLETED' ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs font-medium"
                      onClick={() => onActionClick ? onActionClick(task) : handleCompleteTask(task.id)}
                    >
                      {task.actionLabel || 'Resolve'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-emerald-500"
                      title="Mark as Completed"
                      onClick={() => handleCompleteTask(task.id)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </Button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-500 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Pipeline Health Monitors Section */}
        <div className="pt-3 border-t border-border/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-primary" />
              <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Forensics & Ingestion Pipelines
              </h4>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
              <RefreshCw className="w-3 h-3 text-muted-foreground" /> Auto-sync enabled
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {pipelines.map((pipe) => (
              <div
                key={pipe.service}
                className="p-2.5 rounded-md border border-border/50 bg-background/50 flex flex-col justify-between space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {getServiceStatusIndicator(pipe.status)}
                    <span className="text-xs font-semibold text-foreground truncate">
                      {pipe.service}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {pipe.latencyMs}ms
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {pipe.details}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground/70">
                  Last verified: {pipe.lastRun}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
