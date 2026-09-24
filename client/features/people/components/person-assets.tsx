// @ts-nocheck
"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Smartphone, CreditCard, Car, History, ShieldCheck,
  ChevronDown, ChevronUp, Layers, CheckCircle2, AlertCircle,
  Hash, ArrowUpRight
} from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { MaskedField } from '@/components/sentinel/core/masked-field';
import { HashBadge } from '@/components/sentinel/core/hash-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { StatCard } from '@/components/sentinel/core/stat-card';

export interface PhoneAsset {
  id: string;
  number: string;
  carrier: string;
  confirmed: boolean;
  reliability: string;
  deviceHistory: {
    imei: string;
    imsi?: string;
    model?: string;
    firstSeen: string;
    lastSeen: string;
    source: string;
  }[];
}

export interface BankAccountAsset {
  id: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  holderName: string;
  paymentHandles: string[];
  reliability: string;
  confirmed: boolean;
}

export interface VehicleAsset {
  id: string;
  plateNumber: string;
  vehicleType: string;
  makeModel: string;
  color: string;
  confidenceScore: number;
  reliability: string;
  confirmed: boolean;
}

const SAMPLE_PHONES: PhoneAsset[] = [
  {
    id: 'ph_1',
    number: '+91 98101 23456',
    carrier: 'Bharti Airtel Delhi NCR',
    confirmed: true,
    reliability: 'CORROBORATED',
    deviceHistory: [
      {
        imei: '864209041234567',
        imsi: '404450123456789',
        model: 'Samsung Galaxy A54 5G',
        firstSeen: '2025-11-12',
        lastSeen: '2026-09-18',
        source: 'CDR Intercept Memo #44'
      },
      {
        imei: '358902089876543',
        imsi: '404450987654321',
        model: 'OnePlus Nord CE 3',
        firstSeen: '2025-04-01',
        lastSeen: '2025-11-10',
        source: 'Tower Dump Analysis FIR 42'
      }
    ]
  },
  {
    id: 'ph_2',
    number: '+91 99100 88721',
    carrier: 'Reliance Jio Infocomm',
    confirmed: false,
    reliability: 'MEDIUM',
    deviceHistory: [
      {
        imei: '861102035544332',
        imsi: '405850112233445',
        model: 'Redmi Note 12 Pro',
        firstSeen: '2026-08-01',
        lastSeen: '2026-09-20',
        source: 'Co-conspirator Phonebook Extraction'
      }
    ]
  }
];

const SAMPLE_ACCOUNTS: BankAccountAsset[] = [
  {
    id: 'bnk_1',
    bankName: 'HDFC Bank Ltd',
    accountNumber: '50100492817201',
    ifsc: 'HDFC0000128',
    holderName: 'Rajesh Kumar Sharma',
    paymentHandles: ['rajesh.sharma@okhdfcbank', 'rkdon99@upi'],
    reliability: 'CORROBORATED',
    confirmed: true
  },
  {
    id: 'bnk_2',
    bankName: 'State Bank of India',
    accountNumber: '381920194821',
    ifsc: 'SBIN0004120',
    holderName: 'Sharma Enterprise Sole Prop',
    paymentHandles: ['sharmaenterprises@sbi'],
    reliability: 'HIGH',
    confirmed: true
  }
];

const SAMPLE_VEHICLES: VehicleAsset[] = [
  {
    id: 'veh_1',
    plateNumber: 'DL 3C CQ 8821',
    vehicleType: 'SUV',
    makeModel: 'Mahindra Scorpio-N Black',
    color: 'Deep Forest Black',
    confidenceScore: 0.94,
    reliability: 'CORROBORATED',
    confirmed: true
  },
  {
    id: 'veh_2',
    plateNumber: 'HR 26 DQ 1092',
    vehicleType: 'Sedan',
    makeModel: 'Hyundai Verna 1.5 Turbo',
    color: 'Polar White',
    confidenceScore: 0.81,
    reliability: 'HIGH',
    confirmed: false
  }
];

export interface PersonAssetsProps {
  personId?: string;
  className?: string;
}

export function PersonAssets({ personId = 'per_01h8x9k4', className = '' }: PersonAssetsProps) {
  const [activeCategory, setActiveCategory] = useState<'phones' | 'accounts' | 'vehicles'>('phones');
  const [expandedPhoneId, setExpandedPhoneId] = useState<string | null>(SAMPLE_PHONES[0].id);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Active Phone Lines" value={SAMPLE_PHONES.length} icon={<Smartphone className="w-4 h-4" />} />
        <StatCard title="Bank Accounts &amp; VPAs" value={SAMPLE_ACCOUNTS.length} icon={<CreditCard className="w-4 h-4" />} />
        <StatCard title="Motor Vehicles" value={SAMPLE_VEHICLES.length} icon={<Car className="w-4 h-4" />} />
      </div>

      {/* Category Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-foreground/15 pb-2">
        {[
          { id: 'phones', label: 'Telephony & IMEI History', icon: Smartphone, count: SAMPLE_PHONES.length },
          { id: 'accounts', label: 'Bank Accounts & UPI', icon: CreditCard, count: SAMPLE_ACCOUNTS.length },
          { id: 'vehicles', label: 'Registered Vehicles', icon: Car, count: SAMPLE_VEHICLES.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id as any)}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                  : 'bg-foreground/5 hover:bg-foreground/10 text-foreground/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-background/20 text-white' : 'bg-foreground/10'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="space-y-4">
        {/* PHONES SECTION */}
        {activeCategory === 'phones' && (
          <div className="space-y-4">
            {SAMPLE_PHONES.map((phone) => {
              const isExpanded = expandedPhoneId === phone.id;
              return (
                <div key={phone.id} className="bg-background border border-foreground/15 rounded-xl overflow-hidden shadow-sm">
                  <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-foreground/[0.01]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold text-foreground">{phone.number}</span>
                        <StatusPill
                          status={phone.confirmed ? 'success' : 'warning'}
                          label={phone.confirmed ? 'CONFIRMED SUBSCRIBER' : 'UNVERIFIED CLAIM'}
                        />
                      </div>
                      <p className="text-xs text-foreground/60">
                        Carrier: {phone.carrier} • Reliability: {phone.reliability}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setExpandedPhoneId(isExpanded ? null : phone.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/20 text-xs font-medium hover:bg-foreground/5 transition-colors"
                      >
                        <History className="w-3.5 h-3.5 text-primary" />
                        <span>IMEI History ({phone.deviceHistory.length})</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded IMEI / Device History */}
                  {isExpanded && (
                    <div className="border-t border-foreground/10 p-4 bg-foreground/[0.02] space-y-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-foreground/70 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-primary" /> Associated Device IMEIs &amp; IMSI Lifecycles
                      </span>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-foreground/5 text-foreground/60 uppercase font-mono text-[10px]">
                            <tr>
                              <th className="py-2 px-3">IMEI (15-digit)</th>
                              <th className="py-2 px-3">IMSI</th>
                              <th className="py-2 px-3">Model</th>
                              <th className="py-2 px-3">Activity Window</th>
                              <th className="py-2 px-3">Source Evidence</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-foreground/5">
                            {phone.deviceHistory.map((dev, idx) => (
                              <tr key={idx} className="hover:bg-foreground/[0.02]">
                                <td className="py-2 px-3">
                                  <HashBadge hash={dev.imei} label="IMEI" />
                                </td>
                                <td className="py-2 px-3 font-mono text-foreground/70">{dev.imsi || 'N/A'}</td>
                                <td className="py-2 px-3 font-medium text-foreground">{dev.model || 'Unknown Handset'}</td>
                                <td className="py-2 px-3 text-foreground/60">{dev.firstSeen} → {dev.lastSeen}</td>
                                <td className="py-2 px-3 text-foreground/70">{dev.source}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* BANK ACCOUNTS SECTION */}
        {activeCategory === 'accounts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SAMPLE_ACCOUNTS.map((acc) => (
              <div key={acc.id} className="bg-background border border-foreground/15 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-foreground">{acc.bankName}</h4>
                    <p className="text-xs text-foreground/60 font-mono">IFSC: {acc.ifsc}</p>
                  </div>
                  <StatusPill status="success" label={acc.reliability} />
                </div>

                <div className="space-y-2">
                  <MaskedField
                    label="Account Number"
                    value={acc.accountNumber}
                    reason="RESTRICTED FINANCIAL RECORD"
                    onUnmaskRequest={async () => true}
                  />
                  <div className="text-xs">
                    <span className="text-foreground/50 block">Registered Holder:</span>
                    <span className="font-semibold text-foreground">{acc.holderName}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-foreground/10 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-foreground/60">
                    Linked UPI Handles (VPA):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {acc.paymentHandles.map((vpa, idx) => (
                      <span key={idx} className="font-mono text-xs px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">
                        {vpa}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* VEHICLES SECTION */}
        {activeCategory === 'vehicles' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SAMPLE_VEHICLES.map((veh) => (
              <div key={veh.id} className="bg-background border border-foreground/15 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="font-mono text-base font-bold text-foreground px-2 py-0.5 rounded bg-foreground/5 border border-foreground/15 inline-block">
                      {veh.plateNumber}
                    </span>
                    <h4 className="font-semibold text-sm text-foreground pt-1">{veh.makeModel}</h4>
                  </div>
                  <StatusPill status={veh.confirmed ? 'success' : 'warning'} label={veh.confirmed ? 'VERIFIED' : 'UNCONFIRMED'} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-foreground/10">
                  <div>
                    <span className="text-foreground/50 block">Body Type:</span>
                    <span className="font-medium text-foreground">{veh.vehicleType}</span>
                  </div>
                  <div>
                    <span className="text-foreground/50 block">Color:</span>
                    <span className="font-medium text-foreground">{veh.color}</span>
                  </div>
                  <div>
                    <span className="text-foreground/50 block">Confidence:</span>
                    <span className="font-mono font-bold text-foreground">{Math.round(veh.confidenceScore * 100)}%</span>
                  </div>
                  <div>
                    <span className="text-foreground/50 block">Reliability:</span>
                    <span className="font-medium text-foreground">{veh.reliability}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default PersonAssets;
