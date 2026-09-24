"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Flame, 
  Siren, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Activity, 
  CheckCircle, 
  XCircle, 
  FolderLock, 
  UserCheck, 
  Users, 
  Briefcase
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  CartesianGrid 
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuditStats } from '@/features/security/api/use-audit-stats';

const COLOR_ALLOWED = '#10b981';
const COLOR_DENIED = '#ef4444';
const COLOR_CRITICAL = '#ef4444';
const COLOR_HIGH = '#f97316';
const COLOR_MEDIUM = '#f59e0b';
const COLOR_LOW = '#3b82f6';

export function SecurityStats() {
  const { data: stats, isLoading } = useAuditStats();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // Avoid hydrating charts until mounted, if needed we can do a no-op or just rely on a ref.
    // For now we just remove the synchronous setState that causes cascading renders.
    const timer = setTimeout(() => setIsMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const hourlyData = useMemo(() => {
    if (!stats?.eventsPerHour || stats.eventsPerHour.length === 0) {
      return Array.from({ length: 12 }).map((_, i) => ({
        hour: `${(i * 2).toString().padStart(2, '0')}:00`,
        count: 0,
      }));
    }
    return stats.eventsPerHour.map((item) => {
      const date = new Date(item.hour);
      const label = isNaN(date.getTime())
        ? String(item.hour)
        : date.toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
      return { hour: label, count: item.count };
    });
  }, [stats]);

  const outcomeData = useMemo(() => [
    { name: 'Allowed', value: stats?.outcomes?.allowed ?? 0, color: COLOR_ALLOWED },
    { name: 'Denied', value: stats?.outcomes?.denied ?? 0, color: COLOR_DENIED },
  ], [stats]);

  const totalEvents = (stats?.outcomes?.allowed ?? 0) + (stats?.outcomes?.denied ?? 0);
  const denialRate = totalEvents > 0
    ? (((stats?.outcomes?.denied ?? 0) / totalEvents) * 100).toFixed(1)
    : '0.0';

  const alertData = useMemo(() => [
    { name: 'Critical', count: stats?.alerts?.critical ?? 0, color: COLOR_CRITICAL },
    { name: 'High', count: stats?.alerts?.high ?? 0, color: COLOR_HIGH },
    { name: 'Medium', count: stats?.alerts?.medium ?? 0, color: COLOR_MEDIUM },
    { name: 'Low', count: stats?.alerts?.low ?? 0, color: COLOR_LOW },
  ], [stats]);

  const totalAlerts = alertData.reduce((acc, curr) => acc + curr.count, 0);

  const topCases = useMemo(() => {
    if (!Array.isArray(stats?.topAccessedCases) || stats.topAccessedCases.length === 0) return [];
    return (stats.topAccessedCases as any[]).map((item, idx) => ({
      id: item.caseId || item.id || `CASE-${idx + 101}`,
      title: item.title || item.name || `Investigation #${item.caseId || idx + 101}`,
      count: item.count || item.accessCount || 0,
    }));
  }, [stats]);

  const topActors = useMemo(() => {
    if (!Array.isArray(stats?.topActors) || stats.topActors.length === 0) return [];
    return (stats.topActors as any[]).map((item, idx) => ({
      id: item.userId || item.id || `ACT-${idx + 1}`,
      name: item.name || item.email || `Agent ${item.userId || idx + 1}`,
      role: item.role || 'Investigator',
      count: item.count || item.actionCount || 0,
    }));
  }, [stats]);

  const breakGlassCount = stats?.counters?.breakGlass ?? 0;
  const tripwireCount = stats?.counters?.tripwireHits ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {/* KPI Stat Cards: Break-Glass & Tripwires & Totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className={`border shadow-sm ${breakGlassCount > 0 ? 'border-destructive/40 bg-destructive/5' : 'border-border/60 bg-card'}`}>
          <CardContent className="p-3.5 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Break-Glass</span>
              <Flame className={`w-4 h-4 ${breakGlassCount > 0 ? 'text-destructive animate-pulse' : 'text-muted-foreground'}`} />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className={`text-2xl font-bold font-mono ${breakGlassCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
                {isLoading ? '...' : breakGlassCount}
              </span>
              <Badge variant={breakGlassCount > 0 ? 'destructive' : 'outline'} className="text-[10px] font-mono px-1.5 py-0">
                {breakGlassCount > 0 ? 'ACTIVE' : 'NOMINAL'}
              </Badge>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Emergency policy overrides</p>
          </CardContent>
        </Card>

        <Card className={`border shadow-sm ${tripwireCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : 'border-border/60 bg-card'}`}>
          <CardContent className="p-3.5 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Tripwire Traps</span>
              <Siren className={`w-4 h-4 ${tripwireCount > 0 ? 'text-amber-500 animate-bounce' : 'text-muted-foreground'}`} />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className={`text-2xl font-bold font-mono ${tripwireCount > 0 ? 'text-amber-500' : 'text-foreground'}`}>
                {isLoading ? '...' : tripwireCount}
              </span>
              <Badge variant={tripwireCount > 0 ? 'default' : 'outline'} className={`text-[10px] font-mono px-1.5 py-0 ${tripwireCount > 0 ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30' : ''}`}>
                {tripwireCount > 0 ? 'TRIGGERED' : 'CLEAR'}
              </Badge>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Honeypot resource probes</p>
          </CardContent>
        </Card>

        <Card className="border border-border/60 bg-card shadow-sm">
          <CardContent className="p-3.5 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Audit Volume</span>
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold font-mono text-foreground">
                {isLoading ? '...' : totalEvents.toLocaleString()}
              </span>
              <span className="text-[11px] text-emerald-500 font-medium">
                {100 - parseFloat(denialRate)}% OK
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Total audited requests</p>
          </CardContent>
        </Card>

        <Card className={`border shadow-sm ${totalAlerts > 0 ? 'border-destructive/30 bg-card' : 'border-border/60 bg-card'}`}>
          <CardContent className="p-3.5 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Open Alerts</span>
              <ShieldAlert className={`w-4 h-4 ${totalAlerts > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold font-mono text-foreground">
                {isLoading ? '...' : totalAlerts}
              </span>
              {(stats?.alerts?.critical ?? 0) > 0 && (
                <Badge variant="destructive" className="text-[10px] font-mono px-1.5 py-0">
                  {stats?.alerts?.critical} CRITICAL
                </Badge>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Requiring officer triage</p>
          </CardContent>
        </Card>
      </div>

      {/* Events Per Hour Sparkline Chart */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-4 pb-1">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                Audit Events Velocity (24 Hours)
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Hourly throughput across authentication, authorization, and data access points
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-[10px] font-mono">REAL-TIME SPARKLINE</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          <div className="h-[140px] w-full">
            {isMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eventVelocityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary, #06b6d4)" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="var(--primary, #06b6d4)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                  <XAxis dataKey="hour" stroke="currentColor" opacity={0.4} fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="currentColor" opacity={0.4} fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'var(--color-surface-elevated, #1e293b)', borderColor: 'var(--color-border, #334155)', borderRadius: '8px', fontSize: '12px' }}
                    labelStyle={{ color: 'var(--color-foreground, #f8fafc)', fontWeight: 600 }}
                  />
                  <Area type="monotone" dataKey="count" name="Audit Events" stroke="var(--primary, #06b6d4)" strokeWidth={2} fillOpacity={1} fill="url(#eventVelocityGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Grid: Denied vs Allowed & Alerts by Severity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Denied vs Allowed */}
        <Card className="border border-border/60 bg-card shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Access Outcomes: Allowed vs Denied
              </span>
              <span className="text-xs font-mono text-muted-foreground">Denial Rate: {denialRate}%</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              RBAC access control enforcement outcomes
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="flex items-center justify-between gap-4">
              <div className="h-[130px] w-[130px] shrink-0">
                {isMounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={outcomeData} dataKey="value" innerRadius={36} outerRadius={56} paddingAngle={3} stroke="none">
                        {outcomeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: 'var(--color-surface-elevated, #1e293b)', borderColor: 'var(--color-border, #334155)', borderRadius: '8px', fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">Allowed</span>
                  </div>
                  <span className="font-mono font-bold text-foreground">{(stats?.outcomes?.allowed ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-md bg-destructive/10 border border-destructive/20">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-3.5 h-3.5 text-destructive" />
                    <span className="font-medium text-destructive">Denied (Blocked)</span>
                  </div>
                  <span className="font-mono font-bold text-foreground">{(stats?.outcomes?.denied ?? 0).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Alerts by Severity */}
        <Card className="border border-border/60 bg-card shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Alerts by Severity Tier
              </span>
              <span className="text-xs font-mono text-muted-foreground">Total: {totalAlerts}</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Unresolved security anomalies classified by severity
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="h-[130px] w-full">
              {isMounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={alertData} layout="vertical" margin={{ top: 5, right: 20, left: 15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.1} horizontal={false} />
                    <XAxis type="number" stroke="currentColor" opacity={0.4} fontSize={10} allowDecimals={false} />
                    <YAxis dataKey="name" type="category" stroke="currentColor" opacity={0.6} fontSize={11} width={50} />
                    <Tooltip contentStyle={{ backgroundColor: 'var(--color-surface-elevated, #1e293b)', borderColor: 'var(--color-border, #334155)', borderRadius: '8px', fontSize: '11px' }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {alertData.map((entry, index) => (
                        <Cell key={`bar-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grid: Top Accessed Cases & Top Actors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Accessed Cases */}
        <Card className="border border-border/60 bg-card shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <FolderLock className="w-4 h-4 text-primary" />
                Top Accessed Cases
              </span>
              <Badge variant="outline" className="text-[10px] font-mono">SENSITIVITY FOCUS</Badge>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Cases with highest record reads and investigation activities
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {topCases.length === 0 ? (
              <div className="p-4 text-center rounded-lg border border-dashed border-border/60 bg-muted/20">
                <Briefcase className="w-6 h-6 mx-auto text-muted-foreground/60 mb-1" />
                <p className="text-xs font-medium text-foreground">No High-Frequency Cases</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Case access remains evenly distributed across assigned personnel.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {topCases.slice(0, 4).map((c, i) => (
                  <div key={c.id || i} className="flex items-center justify-between p-2 rounded-md bg-muted/30 border border-border/40 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-muted-foreground w-4">#{i + 1}</span>
                      <div className="truncate">
                        <div className="font-medium text-foreground truncate">{c.title}</div>
                        <div className="text-[10px] font-mono text-muted-foreground">{c.id}</div>
                      </div>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px] shrink-0">
                      {c.count} accesses
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Actors */}
        <Card className="border border-border/60 bg-card shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-primary" />
                Top Active Actors
              </span>
              <Badge variant="outline" className="text-[10px] font-mono">VELOCITY TRACKING</Badge>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Users generating highest audit events in current window
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {topActors.length === 0 ? (
              <div className="p-4 text-center rounded-lg border border-dashed border-border/60 bg-muted/20">
                <UserCheck className="w-6 h-6 mx-auto text-muted-foreground/60 mb-1" />
                <p className="text-xs font-medium text-foreground">No Outlier User Activity</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Operational velocity across all logged personnel is within baseline limits.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {topActors.slice(0, 4).map((actor, i) => (
                  <div key={actor.id || i} className="flex items-center justify-between p-2 rounded-md bg-muted/30 border border-border/40 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-muted-foreground w-4">#{i + 1}</span>
                      <div className="truncate">
                        <div className="font-medium text-foreground truncate">{actor.name}</div>
                        <div className="text-[10px] text-muted-foreground">{actor.role} • {actor.id}</div>
                      </div>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px] shrink-0">
                      {actor.count} ops
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default SecurityStats;
