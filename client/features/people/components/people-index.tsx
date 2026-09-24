// @ts-nocheck
"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Users, User, ShieldAlert, Sparkles, FolderKanban,
  ArrowRight, Languages, SlidersHorizontal, BadgeAlert, Calendar,
} from 'lucide-react';
import { FilterBar, FilterChip } from '@/components/sentinel/core/filter-bar';
import { RiskChip } from '@/components/sentinel/core/risk-chip';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { ClassificationBadge } from '@/components/sentinel/core/classification-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { StatCard } from '@/components/sentinel/core/stat-card';

export interface PersonSummary {
  id: string;
  fullName: string;
  fullNameIndic?: string;
  aliases: string[];
  aliasesIndic?: string[];
  phoneticKeyLat?: string;
  phoneticKeyIndic?: string;
  gender?: string;
  dateOfBirth?: string;
  isMinor: boolean;
  status: 'IDENTIFIED' | 'UNIDENTIFIED';
  sensitivity: 'NONE' | 'VICTIM_SEXUAL_OFFENCE' | 'CHILD_IN_CONFLICT' | 'CHILD_VICTIM_WITNESS';
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  primaryPhone?: string;
  nationalIdMasked?: string;
  caseCount: number;
  faceCount: number;
  lastSeenAt?: string;
}

const SAMPLE_PEOPLE: PersonSummary[] = [
  {
    id: 'per_01h8x9k4',
    fullName: 'Rajesh Kumar Sharma',
    fullNameIndic: 'राजेश कुमार शर्मा',
    aliases: ['Raju', 'RK Don'],
    aliasesIndic: ['राजू', 'आरके'],
    phoneticKeyLat: 'R220 (Metaphone: RJX)',
    phoneticKeyIndic: 'राजेश (RAJESH_IND)',
    gender: 'Male',
    dateOfBirth: '1984-06-15',
    isMinor: false,
    status: 'IDENTIFIED',
    sensitivity: 'NONE',
    riskLevel: 'critical',
    primaryPhone: '+91 98101 23456',
    nationalIdMasked: 'XXXX-XXXX-8912',
    caseCount: 4,
    faceCount: 6,
    lastSeenAt: '2026-09-18',
  },
  {
    id: 'per_02a7b3c9',
    fullName: 'Pooja Verma',
    fullNameIndic: 'पूजा वर्मा',
    aliases: ['Guddi'],
    aliasesIndic: ['गुड्डी'],
    phoneticKeyLat: 'P200 (Metaphone: PJ)',
    phoneticKeyIndic: 'पूजा (PUJA_IND)',
    gender: 'Female',
    dateOfBirth: '2009-11-20',
    isMinor: true,
    status: 'IDENTIFIED',
    sensitivity: 'CHILD_IN_CONFLICT',
    riskLevel: 'medium',
    primaryPhone: '+91 99580 88219',
    nationalIdMasked: 'XXXX-XXXX-3341',
    caseCount: 1,
    faceCount: 2,
    lastSeenAt: '2026-09-22',
  },
  {
    id: 'per_03c4d5e6',
    fullName: 'Protected Subject A-14',
    fullNameIndic: 'संरक्षित व्यक्ति ए-१४',
    aliases: ['Witness 3'],
    phoneticKeyLat: 'P632',
    gender: 'Female',
    isMinor: false,
    status: 'IDENTIFIED',
    sensitivity: 'VICTIM_SEXUAL_OFFENCE',
    riskLevel: 'high',
    primaryPhone: '+91 97110 00192',
    nationalIdMasked: 'XXXX-XXXX-9901',
    caseCount: 2,
    faceCount: 1,
    lastSeenAt: '2026-09-10',
  },
  {
    id: 'per_04u9v8w7',
    fullName: 'Unknown Suspect #204',
    fullNameIndic: 'अज्ञात संदिग्ध #२०४',
    aliases: ['Chhotu', 'Bike Rider'],
    aliasesIndic: ['छोटू'],
    phoneticKeyLat: 'C300',
    phoneticKeyIndic: 'छोटू (CHHOTU_IND)',
    gender: 'Male',
    isMinor: false,
    status: 'UNIDENTIFIED',
    sensitivity: 'NONE',
    riskLevel: 'high',
    caseCount: 3,
    faceCount: 4,
    lastSeenAt: '2026-09-20',
  },
];

export interface PeopleIndexProps {
  initialPeople?: PersonSummary[];
  onSelectPerson?: (person: PersonSummary) => void;
  className?: string;
}

export function PeopleIndex({
  initialPeople = SAMPLE_PEOPLE,
  onSelectPerson,
  className = '',
}: PeopleIndexProps) {
  const [query, setQuery] = useState('');
  const [phoneticMode, setPhoneticMode] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IDENTIFIED' | 'UNIDENTIFIED'>('ALL');
  const [sensitivityFilter, setSensitivityFilter] = useState<string>('ALL');
  const [minorFilter, setMinorFilter] = useState<'ALL' | 'MINORS' | 'ADULTS'>('ALL');
  const [riskFilter, setRiskFilter] = useState<string>('ALL');

  const filters: FilterChip[] = useMemo(() => {
    const list: FilterChip[] = [];
    if (statusFilter !== 'ALL') list.push({ id: 'status', label: 'Status', value: statusFilter });
    if (sensitivityFilter !== 'ALL') list.push({ id: 'sensitivity', label: 'Sensitivity', value: sensitivityFilter });
    if (minorFilter !== 'ALL') list.push({ id: 'minor', label: 'Minor (JJ Act)', value: minorFilter === 'MINORS' ? 'Minors' : 'Adults' });
    if (riskFilter !== 'ALL') list.push({ id: 'risk', label: 'Risk', value: riskFilter.toUpperCase() });
    return list;
  }, [statusFilter, sensitivityFilter, minorFilter, riskFilter]);

  const handleRemoveFilter = (id: string) => {
    if (id === 'status') setStatusFilter('ALL');
    if (id === 'sensitivity') setSensitivityFilter('ALL');
    if (id === 'minor') setMinorFilter('ALL');
    if (id === 'risk') setRiskFilter('ALL');
  };

  const handleClearAll = () => {
    setStatusFilter('ALL');
    setSensitivityFilter('ALL');
    setMinorFilter('ALL');
    setRiskFilter('ALL');
    setQuery('');
  };

  const filteredPeople = useMemo(() => {
    return initialPeople.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (sensitivityFilter !== 'ALL' && p.sensitivity !== sensitivityFilter) return false;
      if (minorFilter === 'MINORS' && !p.isMinor) return false;
      if (minorFilter === 'ADULTS' && p.isMinor) return false;
      if (riskFilter !== 'ALL' && p.riskLevel !== riskFilter) return false;
      if (!query.trim()) return true;

      const q = query.toLowerCase().trim();
      const textMatch =
        p.fullName.toLowerCase().includes(q) ||
        (p.fullNameIndic && p.fullNameIndic.toLowerCase().includes(q)) ||
        p.aliases.some((a) => a.toLowerCase().includes(q)) ||
        (p.aliasesIndic && p.aliasesIndic.some((a) => a.toLowerCase().includes(q))) ||
        (p.primaryPhone && p.primaryPhone.includes(q)) ||
        (p.nationalIdMasked && p.nationalIdMasked.toLowerCase().includes(q));

      if (textMatch) return true;
      if (phoneticMode) {
        return (
          (p.phoneticKeyLat && p.phoneticKeyLat.toLowerCase().includes(q)) ||
          (p.phoneticKeyIndic && p.phoneticKeyIndic.toLowerCase().includes(q))
        );
      }
      return false;
    });
  }, [initialPeople, query, phoneticMode, statusFilter, sensitivityFilter, minorFilter, riskFilter]);

  const stats = useMemo(() => {
    const total = initialPeople.length;
    const identified = initialPeople.filter((p) => p.status === 'IDENTIFIED').length;
    const unidentified = total - identified;
    const sensitive = initialPeople.filter((p) => p.sensitivity !== 'NONE' || p.isMinor).length;
    return { total, identified, unidentified, sensitive };
  }, [initialPeople]);

  return (
    <div className={`space-y-6 max-w-7xl mx-auto p-4 md:p-6 ${className}`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">People 360 Registry</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary font-mono font-medium">Devanagari / Phonetic</span>
          </div>
          <p className="text-sm text-foreground/60">Unified multi-script entity intelligence with JJ Act &amp; P22 statutory protection.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Tracked" value={stats.total} icon={<Users className="w-4 h-4" />} />
        <StatCard title="Identified" value={stats.identified} icon={<User className="w-4 h-4" />} />
        <StatCard title="Unidentified POIs" value={stats.unidentified} icon={<BadgeAlert className="w-4 h-4" />} />
        <StatCard title="Protected (P22 / JJ)" value={stats.sensitive} icon={<ShieldAlert className="w-4 h-4 text-threat" />} />
      </div>

      <div className="bg-background border border-foreground/15 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-foreground/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search in English, हिन्दी / Devanagari, Phone, Alias or Identifier..."
              className="w-full pl-9 pr-24 py-2 text-sm bg-background border border-foreground/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-sans"
            />
            <div className="absolute right-2 top-1.5 flex items-center gap-1 text-xs text-foreground/50 bg-foreground/5 px-2 py-1 rounded">
              <Languages className="w-3.5 h-3.5 text-primary" />
              <span>हि / Eng</span>
            </div>
          </div>
          <button
            onClick={() => setPhoneticMode(!phoneticMode)}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
              phoneticMode ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-foreground/5 border-foreground/20 text-foreground/80'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Phonetic Match
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-foreground/10 text-xs">
          <span className="flex items-center gap-1 font-semibold text-foreground/60 uppercase tracking-wider text-[11px]">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filter:
          </span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground">
            <option value="ALL">All Statuses</option>
            <option value="IDENTIFIED">Identified</option>
            <option value="UNIDENTIFIED">Unidentified</option>
          </select>
          <select value={sensitivityFilter} onChange={(e) => setSensitivityFilter(e.target.value)} className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground">
            <option value="ALL">All Sensitivities (P22)</option>
            <option value="NONE">Standard</option>
            <option value="CHILD_IN_CONFLICT">Child in Conflict (JJ Act)</option>
            <option value="CHILD_VICTIM_WITNESS">Child Victim / Witness</option>
            <option value="VICTIM_SEXUAL_OFFENCE">Victim Sexual Offence</option>
          </select>
          <select value={minorFilter} onChange={(e) => setMinorFilter(e.target.value as any)} className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground">
            <option value="ALL">Age: All</option>
            <option value="MINORS">Minors (&lt;18)</option>
            <option value="ADULTS">Adults (&gt;=18)</option>
          </select>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground">
            <option value="ALL">All Risk Levels</option>
            <option value="low">Low Risk</option>
            <option value="medium">Medium Risk</option>
            <option value="high">High Risk</option>
            <option value="critical">Critical Risk</option>
          </select>
        </div>
        <FilterBar filters={filters} onRemoveFilter={handleRemoveFilter} onClearAll={handleClearAll} />
      </div>

      {filteredPeople.length === 0 ? (
        <EmptyState
          title="No Matching Subjects Found"
          description="Try broadening your search term or switching to phonetic / Devanagari transliteration mode."
          actionLabel="Clear All Filters"
          onAction={handleClearAll}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence>
            {filteredPeople.map((person) => {
              const isSensitive = person.sensitivity !== 'NONE' || person.isMinor;
              return (
                <motion.div
                  key={person.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-background border border-foreground/15 rounded-xl p-5 shadow-sm hover:border-foreground/30 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-base text-foreground">{person.fullName}</h3>
                          {person.fullNameIndic && (
                            <span className="text-xs px-2 py-0.5 rounded bg-foreground/5 text-foreground/80 font-medium">
                              {person.fullNameIndic}
                            </span>
                          )}
                        </div>
                        {(person.phoneticKeyLat || person.phoneticKeyIndic) && (
                          <div className="flex items-center gap-2 text-[11px] text-foreground/50 font-mono">
                            <Sparkles className="w-3 h-3 text-primary/70" />
                            <span>Phonetic: {person.phoneticKeyLat || person.phoneticKeyIndic}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <RiskChip level={person.riskLevel} />
                        <StatusPill status={person.status === 'IDENTIFIED' ? 'success' : 'warning'} label={person.status} />
                      </div>
                    </div>

                    {isSensitive && (
                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        {person.isMinor && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-threat bg-threat/10 border border-threat/30 px-2 py-0.5 rounded">
                            <ShieldAlert className="w-3 h-3" /> JJ ACT S.74 (MINOR)
                          </span>
                        )}
                        {person.sensitivity !== 'NONE' && (
                          <ClassificationBadge level="RESTRICTED" className="text-[10px] py-0.5" />
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-foreground/10">
                      <div>
                        <span className="text-foreground/50 block">Aliases:</span>
                        <span className="text-foreground/80 font-medium truncate block">
                          {person.aliases.concat(person.aliasesIndic || []).join(', ') || 'None recorded'}
                        </span>
                      </div>
                      <div>
                        <span className="text-foreground/50 block">Identifier:</span>
                        <span className="text-foreground/80 font-mono">{person.nationalIdMasked || 'Unassigned'}</span>
                      </div>
                      <div>
                        <span className="text-foreground/50 block">Linked Cases:</span>
                        <span className="text-foreground/80 font-medium flex items-center gap-1">
                          <FolderKanban className="w-3 h-3 text-foreground/40" /> {person.caseCount} active cases
                        </span>
                      </div>
                      <div>
                        <span className="text-foreground/50 block">Face Biometrics:</span>
                        <span className="text-foreground/80 font-medium">{person.faceCount} embeddings</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-foreground/10 text-xs">
                    <span className="text-foreground/50 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> Active: {person.lastSeenAt || 'Recent'}
                    </span>
                    {onSelectPerson ? (
                      <button onClick={() => onSelectPerson(person)} className="inline-flex items-center gap-1 text-primary hover:text-primary/80 font-medium">
                        View 360° Profile <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <Link href={`/people/${person.id}`} className="inline-flex items-center gap-1 text-primary hover:text-primary/80 font-medium">
                        View 360° Profile <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

export default PeopleIndex;
