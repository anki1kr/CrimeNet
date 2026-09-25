"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import {
  User, ShieldAlert, ShieldCheck, Lock, Unlock, Eye, Sparkles,
  Phone, Building2, Car, Network, ScanFace, GitMerge,
  ChevronLeft, AlertTriangle, FileBadge, Calendar, MapPin
} from 'lucide-react';
import { MaskedField } from '@/components/sentinel/core/masked-field';
import { RiskChip } from '@/components/sentinel/core/risk-chip';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { ClassificationBadge } from '@/components/sentinel/core/classification-badge';
import { StatCard } from '@/components/sentinel/core/stat-card';
import { RelationshipMiniGraph } from './relationship-mini-graph';
import { PersonAssets } from './person-assets';
import { FaceGallery } from './face-gallery';
import { MergeHistory } from './merge-history';

export interface People360ProfileProps {
  personId?: string;
  initialData?: any;
  className?: string;
}

const DEFAULT_PERSON = {
  id: 'per_01h8x9k4',
  fullName: 'Rajesh Kumar Sharma',
  fullNameIndic: 'राजेश कुमार शर्मा',
  aliases: ['Raju', 'RK Don', 'Subhash Bihari'],
  aliasesIndic: ['राजू', 'आरके डॉन', 'सुभाष बिहारी'],
  phoneticKeyLat: 'R220 (Metaphone: RJX)',
  phoneticKeyIndic: 'राजेश (RAJESH_IND)',
  gender: 'Male',
  dateOfBirth: '1984-06-15',
  isMinor: false,
  status: 'IDENTIFIED',
  identitySource: 'CONFIRMED',
  sensitivity: 'NONE',
  riskLevel: 'critical',
  photoUrl: null,
  photoR2Key: 'photos/persons/per_01h8x9k4.webp',
  nationalId: '8912-4412-9901',
  primaryPhone: '+91 98101 23456',
  secondaryPhone: '+91 99100 88721',
  address: 'Plot 44, Block C, Rohini Sector 18, New Delhi 110085',
  cases: [
    { id: 'case_2026_091', firNumber: 'FIR 104/2026', title: 'Extortion Ring Syndicate', role: 'ACCUSED', station: 'Rohini North' },
    { id: 'case_2026_042', firNumber: 'FIR 42/2026', title: 'Arms Act Interception', role: 'SUSPECT', station: 'Special Cell' },
  ],
  stats: { associatesCount: 14, assetsCount: 7, facesCount: 5, mergesCount: 2 }
};

export function People360Profile({
  personId = 'per_01h8x9k4',
  initialData,
  className = ''
}: People360ProfileProps) {
  const [person, setPerson] = useState(initialData || DEFAULT_PERSON);
  const [activeTab, setActiveTab] = useState<'overview' | 'assets' | 'graph' | 'faces' | 'merges'>('overview');
  const [photoPermitted, setPhotoPermitted] = useState(false);
  const [photoRequestPending, setPhotoRequestPending] = useState(false);

  const isSensitive = person.sensitivity !== 'NONE' || person.isMinor;
  const isPhotoBlocked = isSensitive && !photoPermitted;

  const handleRequestPhotoClearance = async () => {
    setPhotoRequestPending(true);
    await new Promise((r) => setTimeout(r, 600));
    setPhotoPermitted(true);
    setPhotoRequestPending(false);
  };

  return (
    <div className={`max-w-7xl mx-auto p-4 md:p-6 space-y-6 ${className}`}>
      {/* Navigation breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/people"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/60 hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to People Registry
        </Link>
        <div className="flex items-center gap-2">
          {person.isMinor && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-threat bg-threat/10 border border-threat/40 px-2.5 py-1 rounded">
              <ShieldAlert className="w-3.5 h-3.5" /> JJ ACT S.74 (MINOR SUBJECT)
            </span>
          )}
          <ClassificationBadge
            level={person.sensitivity !== 'NONE' ? 'RESTRICTED' : 'ROUTINE'}
          />
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-background border border-foreground/15 rounded-xl shadow-sm overflow-hidden">
        {/* Sensitive Statutory Banner if applicable */}
        {isSensitive && (
          <div className="bg-threat/10 border-b border-threat/30 px-4 py-2 flex items-center justify-between text-xs text-threat font-medium">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                <strong>STATUTORY PROTECTION ACTIVE:</strong> Data masking enforced per JJ Act 2015 s.74, POCSO Act, and P22 sensitive subject protocol.
              </span>
            </div>
            <span className="font-mono text-[11px] uppercase tracking-wider">{person.sensitivity}</span>
          </div>
        )}

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Photo Section with permission gating */}
          <div className="lg:col-span-3 flex flex-col items-center gap-3">
            <div className="relative w-40 h-48 rounded-lg border-2 border-dashed border-foreground/20 bg-foreground/5 flex flex-col items-center justify-center overflow-hidden text-center p-3">
              {isPhotoBlocked ? (
                <div className="flex flex-col items-center gap-2 p-2">
                  <div className="p-3 bg-threat/10 rounded-full text-threat">
                    <Lock className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-bold text-threat uppercase tracking-wider">Photo Withheld</span>
                  <p className="text-[10px] text-foreground/60 leading-tight">
                    Protected identity per P22 &amp; JJ Act s.74. Clearance required.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center w-full h-full bg-foreground/10 text-foreground">
                  <User className="w-16 h-16 text-foreground/40" />
                  <span className="text-xs font-medium text-foreground/70 mt-2">Biometric Photo</span>
                </div>
              )}

              {photoPermitted && (
                <div className="absolute top-2 right-2 bg-verified text-background rounded-full p-1" title="Clearance Granted">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
              )}
            </div>

            {isPhotoBlocked && (
              <button
                onClick={handleRequestPhotoClearance}
                disabled={photoRequestPending}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-foreground/10 hover:bg-foreground/20 text-foreground text-xs font-medium transition-colors disabled:opacity-50"
              >
                {photoRequestPending ? (
                  <span>Authorizing...</span>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Request Photo Clearance
                  </>
                )}
              </button>
            )}
          </div>

          {/* Name & Basic Details */}
          <div className="lg:col-span-9 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-foreground/10 pb-4">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-2xl font-bold text-foreground">{person.fullName}</h2>
                  {person.fullNameIndic && (
                    <span className="text-base px-2.5 py-0.5 rounded bg-foreground/5 text-foreground/80 font-medium">
                      {person.fullNameIndic}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-foreground/60 font-mono">
                  <span>ID: {person.id}</span>
                  <span>•</span>
                  <span>Source: {person.identitySource}</span>
                  <span>•</span>
                  <span>Gender: {person.gender}</span>
                  <span>•</span>
                  <span>DOB: {person.dateOfBirth} {person.isMinor ? '(<18)' : ''}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <RiskChip level={person.riskLevel} />
                <StatusPill
                  status={person.status === 'IDENTIFIED' ? 'success' : 'warning'}
                  label={person.status}
                />
              </div>
            </div>

            {/* Aliases & Phonetic Transliterations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-foreground/[0.02] border border-foreground/10 rounded-lg p-3">
              <div>
                <span className="text-foreground/50 block font-semibold uppercase tracking-wider text-[10px] mb-1">
                  Recorded Aliases (Latin / Indic):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {person.aliases.concat(person.aliasesIndic || []).map((alias: any, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-background border border-foreground/15 text-foreground font-medium">
                      {alias}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-foreground/50 block font-semibold uppercase tracking-wider text-[10px] mb-1">
                  Phonetic &amp; Transliteration Keys:
                </span>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>Lat: {person.phoneticKeyLat || 'N/A'}</span>
                  <span>|</span>
                  <span>Indic: {person.phoneticKeyIndic || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Masked Identifiers (Using Sentinel MaskedField) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MaskedField
                label="Aadhaar / National Identity Number"
                value={person.nationalId}
                reason="RESTRICTED - P22 CLEARANCE REQUIRED"
                onUnmaskRequest={async () => true}
              />
              <MaskedField
                label="Primary Mobile (E.164 Subscriber)"
                value={person.primaryPhone}
                reason="SENSITIVE PII - SECTION 74 JJ ACT"
                onUnmaskRequest={async () => true}
              />
            </div>

            <MaskedField
              label="Verified Residence / Address"
              value={person.address}
              reason="CONFIDENTIAL RESIDENTIAL RECORD"
              onUnmaskRequest={async () => true}
            />
          </div>
        </div>

        {/* Quick Tabs Bar */}
        <div className="flex items-center gap-1 px-6 border-t border-foreground/10 bg-foreground/[0.02] overflow-x-auto text-xs font-medium">
          {[
            { id: 'overview', label: 'Overview & Cases', icon: FileBadge, count: person.cases.length },
            { id: 'assets', label: 'Assets & IMEIs', icon: Car, count: person.stats.assetsCount },
            { id: 'graph', label: 'Relationship Graph', icon: Network, count: person.stats.associatesCount },
            { id: 'faces', label: 'Face Gallery (P19)', icon: ScanFace, count: person.stats.facesCount },
            { id: 'merges', label: 'Merge History', icon: GitMerge, count: person.stats.mergesCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-foreground/60 hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-primary/20 text-primary' : 'bg-foreground/10 text-foreground/60'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Active Cases" value={person.cases.length} icon={<FileBadge className="w-4 h-4" />} />
              <StatCard title="Associates" value={person.stats.associatesCount} icon={<Network className="w-4 h-4" />} />
              <StatCard title="Linked Assets" value={person.stats.assetsCount} icon={<Car className="w-4 h-4" />} />
              <StatCard title="Face Samples" value={person.stats.facesCount} icon={<ScanFace className="w-4 h-4" />} />
            </div>

            <div className="bg-background border border-foreground/15 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <FileBadge className="w-4 h-4 text-primary" /> Associated Police Cases
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {person.cases.map((c: any) => (
                  <div key={c.id} className="border border-foreground/15 rounded-lg p-4 bg-foreground/[0.01] hover:border-foreground/30 transition-all flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-primary">{c.firNumber}</span>
                        <StatusPill status="info" label={c.role} />
                      </div>
                      <h4 className="font-semibold text-sm text-foreground">{c.title}</h4>
                      <p className="text-xs text-foreground/50">Station Jurisdiction: {c.station}</p>
                    </div>
                    <Link
                      href={`/cases/${c.id}`}
                      className="text-xs font-medium text-primary hover:underline flex items-center gap-1 self-start"
                    >
                      Open Case Workspace →
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'assets' && (
          <motion.div key="assets" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <PersonAssets personId={person.id} />
          </motion.div>
        )}

        {activeTab === 'graph' && (
          <motion.div key="graph" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <RelationshipMiniGraph personId={person.id} personName={person.fullName} />
          </motion.div>
        )}

        {activeTab === 'faces' && (
          <motion.div key="faces" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <FaceGallery personId={person.id} />
          </motion.div>
        )}

        {activeTab === 'merges' && (
          <motion.div key="merges" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <MergeHistory personId={person.id} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default People360Profile;
