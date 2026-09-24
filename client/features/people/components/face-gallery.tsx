// @ts-nocheck
"use client";

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ScanFace, Sparkles, CheckCircle2, XCircle, Filter,
  ShieldCheck, Camera, Layers, AlertTriangle, Eye, RefreshCw
} from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { ClassificationBadge } from '@/components/sentinel/core/classification-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { StatCard } from '@/components/sentinel/core/stat-card';

export interface FaceItem {
  id: string;
  evidenceFileId: string;
  sourceKind: 'MUGSHOT' | 'CCTV' | 'DOCUMENT_OCR' | 'FIELD_PHOTO';
  tier: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNCALIBRATED';
  matchScore: number;
  detectorConfidence: number;
  qualityScore: number;
  restored: boolean;
  pineconeSynced: boolean;
  status: 'CONFIRMED' | 'PENDING' | 'REJECTED';
  capturedAt: string;
  location?: string;
  notes?: string;
}

const SAMPLE_FACES: FaceItem[] = [
  {
    id: 'emb_01',
    evidenceFileId: 'ev_mugshot_2024',
    sourceKind: 'MUGSHOT',
    tier: 'HIGH',
    matchScore: 0.962,
    detectorConfidence: 0.99,
    qualityScore: 0.94,
    restored: false,
    pineconeSynced: true,
    status: 'CONFIRMED',
    capturedAt: '2024-03-12',
    location: 'Rohini Police Station Special Cell',
    notes: 'Official enrollment portrait'
  },
  {
    id: 'emb_02',
    evidenceFileId: 'ev_cctv_rohini_toll',
    sourceKind: 'CCTV',
    tier: 'HIGH',
    matchScore: 0.884,
    detectorConfidence: 0.82,
    qualityScore: 0.78,
    restored: true,
    pineconeSynced: true,
    status: 'CONFIRMED',
    capturedAt: '2026-09-18 19:42',
    location: 'Rohini Toll Plaza Camera #04',
    notes: 'Restored via GFPGAN v1.3.8 face enhancer'
  },
  {
    id: 'emb_03',
    evidenceFileId: 'ev_ocr_pass_scan',
    sourceKind: 'DOCUMENT_OCR',
    tier: 'MEDIUM',
    matchScore: 0.762,
    detectorConfidence: 0.88,
    qualityScore: 0.71,
    restored: true,
    pineconeSynced: true,
    status: 'PENDING',
    capturedAt: '2026-08-11',
    location: 'Seized Fake Voter ID Document',
    notes: 'Low-res scan enhanced via AI restoration'
  },
  {
    id: 'emb_04',
    evidenceFileId: 'ev_cctv_gas_station',
    sourceKind: 'CCTV',
    tier: 'LOW',
    matchScore: 0.584,
    detectorConfidence: 0.65,
    qualityScore: 0.44,
    restored: false,
    pineconeSynced: false,
    status: 'PENDING',
    capturedAt: '2026-09-15 02:14',
    location: 'GT Karnal Road Fuel Station',
    notes: 'Extreme angle night-vision camera'
  }
];

export interface FaceGalleryProps {
  personId?: string;
  className?: string;
}

export function FaceGallery({ personId = 'per_01h8x9k4', className = '' }: FaceGalleryProps) {
  const [faces, setFaces] = useState<FaceItem[]>(SAMPLE_FACES);
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [selectedFace, setSelectedFace] = useState<FaceItem | null>(SAMPLE_FACES[0]);

  const filteredFaces = useMemo(() => {
    return faces.filter((f) => {
      if (tierFilter !== 'ALL' && f.tier !== tierFilter) return false;
      if (sourceFilter !== 'ALL' && f.sourceKind !== sourceFilter) return false;
      return true;
    });
  }, [faces, tierFilter, sourceFilter]);

  const handleStatusChange = (id: string, newStatus: 'CONFIRMED' | 'REJECTED') => {
    setFaces((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
    );
  };

  const getTierColor = (tier: FaceItem['tier']) => {
    switch (tier) {
      case 'HIGH':
        return 'text-verified bg-verified/10 border-verified/30';
      case 'MEDIUM':
        return 'text-attention bg-attention/10 border-attention/30';
      case 'LOW':
        return 'text-threat bg-threat/10 border-threat/30';
      case 'UNCALIBRATED':
      default:
        return 'text-foreground/60 bg-foreground/5 border-foreground/20';
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* P19 Calibration Notice & Stat Cards */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <ScanFace className="w-5 h-5 text-primary shrink-0" />
          <div>
            <h4 className="font-bold text-foreground">P19 Calibrated Facial Embeddings</h4>
            <p className="text-foreground/70">
              InsightFace buffalo_l &amp; GFPGAN restoration. Matches classified into strict statistical confidence tiers.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-foreground/70">
          <span className="px-2 py-0.5 rounded bg-background border border-foreground/15">
            HIGH: &ge;85%
          </span>
          <span className="px-2 py-0.5 rounded bg-background border border-foreground/15">
            MED: 70-84%
          </span>
          <span className="px-2 py-0.5 rounded bg-background border border-foreground/15">
            LOW: &lt;70%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Embeddings" value={faces.length} icon={<ScanFace className="w-4 h-4" />} />
        <StatCard title="High Tier (Verified)" value={faces.filter((f) => f.tier === 'HIGH').length} icon={<ShieldCheck className="w-4 h-4 text-verified" />} />
        <StatCard title="GFPGAN Restored" value={faces.filter((f) => f.restored).length} icon={<Sparkles className="w-4 h-4 text-primary" />} />
        <StatCard title="Pending Review" value={faces.filter((f) => f.status === 'PENDING').length} icon={<AlertTriangle className="w-4 h-4 text-attention" />} />
      </div>

      {/* Filter Bar */}
      <div className="bg-background border border-foreground/15 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-foreground/50" />
          <span className="font-semibold text-foreground/70 uppercase tracking-wider text-[11px]">Filter:</span>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground"
          >
            <option value="ALL">All Tiers (P19)</option>
            <option value="HIGH">High Tier (&ge;85%)</option>
            <option value="MEDIUM">Medium Tier (70-84%)</option>
            <option value="LOW">Low Tier (&lt;70%)</option>
            <option value="UNCALIBRATED">Uncalibrated</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="bg-background border border-foreground/20 rounded px-2.5 py-1 text-xs text-foreground"
          >
            <option value="ALL">All Sources</option>
            <option value="MUGSHOT">Mugshot / Custody</option>
            <option value="CCTV">CCTV Surveillance</option>
            <option value="DOCUMENT_OCR">Document OCR</option>
            <option value="FIELD_PHOTO">Field Camera</option>
          </select>
        </div>

        <button
          onClick={() => { setTierFilter('ALL'); setSourceFilter('ALL'); }}
          className="text-xs text-foreground/60 hover:text-foreground underline"
        >
          Reset Filters
        </button>
      </div>

      {/* Gallery Grid */}
      {filteredFaces.length === 0 ? (
        <EmptyState
          title="No Face Embeddings Match Filters"
          description="Adjust your tier or source filter to inspect other biometric vectors."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredFaces.map((face) => {
              const isSelected = selectedFace?.id === face.id;
              return (
                <motion.div
                  key={face.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`bg-background border rounded-xl p-4 shadow-sm space-y-3 transition-all ${
                    isSelected ? 'border-primary ring-1 ring-primary' : 'border-foreground/15 hover:border-foreground/30'
                  }`}
                  onClick={() => setSelectedFace(face)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border font-mono ${getTierColor(face.tier)}`}>
                        {face.tier} TIER
                      </span>
                      {face.restored && (
                        <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-medium">
                          <Sparkles className="w-3 h-3" /> GFPGAN
                        </span>
                      )}
                    </div>
                    <StatusPill
                      status={face.status === 'CONFIRMED' ? 'success' : face.status === 'REJECTED' ? 'error' : 'warning'}
                      label={face.status}
                    />
                  </div>

                  {/* Face Preview Frame */}
                  <div className="relative h-44 rounded-lg bg-foreground/5 border border-foreground/10 flex flex-col items-center justify-center overflow-hidden">
                    <ScanFace className="w-14 h-14 text-foreground/25" />
                    <span className="text-[11px] font-medium text-foreground/50 mt-2">
                      {face.sourceKind} CAPTURE
                    </span>
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] px-2 py-1 rounded bg-background/90 backdrop-blur border border-foreground/10 font-mono">
                      <span>Match: <strong>{(face.matchScore * 100).toFixed(1)}%</strong></span>
                      <span>Quality: {(face.qualityScore * 100).toFixed(0)}%</span>
                    </div>
                  </div>

                  {/* Metadata Details */}
                  <div className="text-xs space-y-1 pt-1 text-foreground/70">
                    <p className="font-medium text-foreground flex items-center gap-1 truncate">
                      <Camera className="w-3.5 h-3.5 text-foreground/40 shrink-0" />
                      {face.location || 'Unknown Location'}
                    </p>
                    <p className="text-[11px] text-foreground/50">Timestamp: {face.capturedAt}</p>
                    {face.notes && <p className="text-[11px] italic text-foreground/60">{face.notes}</p>}
                  </div>

                  {/* Verification Actions */}
                  <div className="pt-2 border-t border-foreground/10 flex items-center justify-between gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStatusChange(face.id, 'CONFIRMED');
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-verified/10 hover:bg-verified/20 text-verified text-xs font-semibold transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Match
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStatusChange(face.id, 'REJECTED');
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-threat/10 hover:bg-threat/20 text-threat text-xs font-semibold transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject Pair
                    </button>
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

export default FaceGallery;
