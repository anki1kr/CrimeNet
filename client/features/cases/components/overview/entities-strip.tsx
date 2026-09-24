// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { 
  Users, 
  Phone, 
  CreditCard, 
  Car, 
  ChevronRight, 
  Layers
} from 'lucide-react';
import { MaskedField } from '@/components/sentinel/core/masked-field';
import { RiskChip, type RiskLevel } from '@/components/sentinel/core/risk-chip';
import { Badge } from '@/components/ui/badge';

export type EntityTabType = 'all' | 'people' | 'phones' | 'accounts' | 'vehicles';

export interface PersonEntity {
  id: string;
  name: string;
  role: 'SUSPECT' | 'VICTIM' | 'WITNESS' | 'ASSOCIATE';
  sensitivity: 'NONE' | 'VICTIM_SEXUAL_OFFENCE' | 'CHILD_IN_CONFLICT' | 'CHILD_VICTIM_WITNESS';
  riskLevel: RiskLevel;
  aliases?: string[];
  nationalId?: string;
  unmaskReason?: string;
}

export interface PhoneEntity {
  id: string;
  phoneNumber: string;
  carrier?: string;
  circle?: string;
  callCount: number;
  imei?: string;
  isSensitive?: boolean;
  linkedPersonName?: string;
}

export interface FinancialEntity {
  id: string;
  accountNumber: string;
  institution: string;
  accountType: 'SAVINGS' | 'CURRENT' | 'UPI_VPA' | 'WALLET';
  transactionVolume: string;
  flagCount: number;
  isSensitive?: boolean;
}

export interface VehicleEntity {
  id: string;
  registrationPlate: string;
  makeModel: string;
  registeredOwner: string;
  isWanted?: boolean;
  sightingCount: number;
}

export interface EntitiesStripProps {
  caseId: string;
  people?: PersonEntity[];
  phones?: PhoneEntity[];
  accounts?: FinancialEntity[];
  vehicles?: VehicleEntity[];
  onSelectEntity?: (type: string, id: string) => void;
  className?: string;
}

export function EntitiesStrip({
  caseId,
  people: initialPeople,
  phones: initialPhones,
  accounts: initialAccounts,
  vehicles: initialVehicles,
  onSelectEntity,
  className = '',
}: EntitiesStripProps) {
  const [activeTab, setActiveTab] = useState<EntityTabType>('all');

  const people: PersonEntity[] = initialPeople || [
    {
      id: 'p-1',
      name: 'Rajesh @ Raju Pehelwan',
      role: 'SUSPECT',
      sensitivity: 'NONE',
      riskLevel: 'critical',
      aliases: ['Raju Pehelwan', 'RP South'],
      nationalId: 'XXXX-XXXX-4819',
    },
    {
      id: 'p-2',
      name: 'Simran Kaur (Protected Subject)',
      role: 'VICTIM',
      sensitivity: 'VICTIM_SEXUAL_OFFENCE',
      riskLevel: 'high',
      unmaskReason: 'BNS s.72 PROTECTED IDENTITY - IO ORDER REQUIRED',
    },
    {
      id: 'p-3',
      name: 'Amitabh Sen',
      role: 'WITNESS',
      sensitivity: 'NONE',
      riskLevel: 'low',
    },
  ];

  const phones: PhoneEntity[] = initialPhones || [
    {
      id: 'ph-1',
      phoneNumber: '+91 98101 23456',
      carrier: 'Airtel',
      circle: 'Delhi NCR',
      callCount: 142,
      imei: '864209048123901',
      linkedPersonName: 'Rajesh Pehelwan',
    },
    {
      id: 'ph-2',
      phoneNumber: '+91 97110 98765',
      carrier: 'Jio',
      circle: 'Haryana',
      callCount: 89,
      isSensitive: true,
      linkedPersonName: 'Hawala Courier C-2',
    },
  ];

  const accounts: FinancialEntity[] = initialAccounts || [
    {
      id: 'fa-1',
      accountNumber: 'SBI-009182390192',
      institution: 'State Bank of India',
      accountType: 'CURRENT',
      transactionVolume: '₹42,50,000',
      flagCount: 7,
      isSensitive: true,
    },
    {
      id: 'fa-2',
      accountNumber: 'syndicate.node@okhdfcbank',
      institution: 'HDFC Bank (UPI)',
      accountType: 'UPI_VPA',
      transactionVolume: '₹8,90,000',
      flagCount: 4,
    },
  ];

  const vehicles: VehicleEntity[] = initialVehicles || [
    {
      id: 'vh-1',
      registrationPlate: 'DL 01 AB 8844',
      makeModel: 'Mahindra Scorpio (Black)',
      registeredOwner: 'Rajesh Pehelwan',
      isWanted: true,
      sightingCount: 6,
    },
    {
      id: 'vh-2',
      registrationPlate: 'HR 26 DQ 1928',
      makeModel: 'Hyundai Creta (White)',
      registeredOwner: 'Sunil Traders Pvt Ltd',
      isWanted: false,
      sightingCount: 2,
    },
  ];

  const totalCount = people.length + phones.length + accounts.length + vehicles.length;

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-4 ${className}`}>
      {/* Header and Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
            Key Entity Dossier
          </h3>
          <Badge variant="secondary" className="font-mono text-xs">
            {totalCount} Total
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'all', label: `All (${totalCount})`, icon: null },
            { id: 'people', label: `People (${people.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'phones', label: `Phones (${phones.length})`, icon: <Phone className="w-3.5 h-3.5" /> },
            { id: 'accounts', label: `Accounts (${accounts.length})`, icon: <CreditCard className="w-3.5 h-3.5" /> },
            { id: 'vehicles', label: `Vehicles (${vehicles.length})`, icon: <Car className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as EntityTabType)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Entity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* PEOPLE */}
        {(activeTab === 'all' || activeTab === 'people') &&
          people.map((p) => (
            <div key={p.id} className="group rounded-lg border border-border/60 bg-muted/20 p-3.5 hover:border-primary/40 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-mono text-[11px] font-semibold uppercase text-muted-foreground">{p.role}</span>
                  </div>
                  <RiskChip level={p.riskLevel} />
                </div>
                {p.sensitivity !== 'NONE' ? (
                  <MaskedField value={p.name} label="Protected Identity" reason={p.unmaskReason || 'BNS s.72 SENSITIVE SUBJECT'} />
                ) : (
                  <div>
                    <h4 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">{p.name}</h4>
                    {p.aliases?.length && <p className="text-[11px] text-muted-foreground truncate">aka {p.aliases.join(', ')}</p>}
                    {p.nationalId && <p className="font-mono text-[11px] text-muted-foreground mt-0.5">ID: {p.nationalId}</p>}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Subject</span>
                <button onClick={() => onSelectEntity?.('person', p.id)} className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium">
                  Profile <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}

        {/* PHONES */}
        {(activeTab === 'all' || activeTab === 'phones') &&
          phones.map((ph) => (
            <div key={ph.id} className="group rounded-lg border border-border/60 bg-muted/20 p-3.5 hover:border-primary/40 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-mono text-[11px] font-semibold uppercase text-muted-foreground">MSISDN</span>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">{ph.callCount} Calls</Badge>
                </div>
                {ph.isSensitive ? (
                  <MaskedField value={ph.phoneNumber} label="Intercepted Line" reason="RESTRICTED SURVEILLANCE INTERCEPT" />
                ) : (
                  <div>
                    <h4 className="font-mono font-semibold text-sm text-foreground group-hover:text-primary transition-colors">{ph.phoneNumber}</h4>
                    <p className="text-[11px] text-muted-foreground">{ph.carrier} • {ph.circle}</p>
                    {ph.linkedPersonName && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">Linked: {ph.linkedPersonName}</p>}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                <span className="font-mono text-muted-foreground truncate">IMEI: {ph.imei?.slice(-6) || 'N/A'}</span>
                <button onClick={() => onSelectEntity?.('phone', ph.id)} className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium">
                  CDR View <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}

        {/* ACCOUNTS */}
        {(activeTab === 'all' || activeTab === 'accounts') &&
          accounts.map((acc) => (
            <div key={acc.id} className="group rounded-lg border border-border/60 bg-muted/20 p-3.5 hover:border-primary/40 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-mono text-[11px] font-semibold uppercase text-muted-foreground">{acc.accountType}</span>
                  </div>
                  <Badge variant="destructive" className="font-mono text-[10px]">{acc.flagCount} Flags</Badge>
                </div>
                {acc.isSensitive ? (
                  <MaskedField value={acc.accountNumber} label="Financial Node" reason="FINANCIAL CLEARANCE REQUIRED" />
                ) : (
                  <div>
                    <h4 className="font-mono font-semibold text-sm text-foreground group-hover:text-primary transition-colors">{acc.accountNumber}</h4>
                    <p className="text-[11px] text-muted-foreground">{acc.institution}</p>
                    <p className="font-mono text-xs font-semibold text-rose-500 mt-1">Vol: {acc.transactionVolume}</p>
                  </div>
                )}
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">P22 Ledger</span>
                <button onClick={() => onSelectEntity?.('account', acc.id)} className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium">
                  Trace <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}

        {/* VEHICLES */}
        {(activeTab === 'all' || activeTab === 'vehicles') &&
          vehicles.map((veh) => (
            <div key={veh.id} className="group rounded-lg border border-border/60 bg-muted/20 p-3.5 hover:border-primary/40 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-mono text-[11px] font-semibold uppercase text-muted-foreground">ANPR</span>
                  </div>
                  {veh.isWanted ? (
                    <Badge variant="destructive" className="text-[10px] uppercase font-mono">Wanted</Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] font-mono">{veh.sightingCount} Hits</Badge>
                  )}
                </div>
                <div>
                  <h4 className="font-mono font-bold text-sm tracking-wider text-foreground group-hover:text-primary transition-colors">{veh.registrationPlate}</h4>
                  <p className="text-[11px] text-muted-foreground">{veh.makeModel}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">Owner: {veh.registeredOwner}</p>
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Fastag</span>
                <button onClick={() => onSelectEntity?.('vehicle', veh.id)} className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium">
                  Sightings <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
