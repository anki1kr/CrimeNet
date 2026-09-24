import type { SourceReliabilityTier, GraphEdgeType, EvidenceSourceType } from './types';

export function formatGraphIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d =
      typeof isoOrDate === 'number' || typeof isoOrDate === 'string'
        ? new Date(isoOrDate)
        : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return (
      d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }) + ' IST'
    );
  } catch {
    return String(isoOrDate);
  }
}

export function formatGraphDateIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d =
      typeof isoOrDate === 'number' || typeof isoOrDate === 'string'
        ? new Date(isoOrDate)
        : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(isoOrDate);
  }
}

export function formatGraphTimeIST(isoOrDate?: string | Date | number | null): string {
  if (!isoOrDate) return '—';
  try {
    const d =
      typeof isoOrDate === 'number' || typeof isoOrDate === 'string'
        ? new Date(isoOrDate)
        : isoOrDate;
    if (isNaN(d.getTime())) return String(isoOrDate);
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(isoOrDate);
  }
}

export function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

export function truncateHash(hash?: string, chars = 6): string {
  if (!hash) return '—';
  if (hash.length <= chars * 2) return hash;
  return `${hash.slice(0, chars)}...${hash.slice(-chars)}`;
}

export function getReliabilityMeta(tier?: SourceReliabilityTier | string) {
  switch (tier) {
    case 'CORROBORATED':
      return {
        label: 'Corroborated',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
      };
    case 'HIGH':
      return {
        label: 'High Reliability',
        badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
      };
    case 'MEDIUM':
      return {
        label: 'Medium Reliability',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
      };
    case 'LOW':
      return {
        label: 'Low Reliability',
        badgeClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20'
      };
    case 'UNVERIFIED':
    default:
      return {
        label: 'Unverified Raw',
        badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
      };
  }
}

export const EDGE_TYPE_CONFIG: Record<
  GraphEdgeType,
  { label: string; description: string; color: string; bg: string }
> = {
  CALL_RECORD: {
    label: 'Call Record (CDR)',
    description: 'Telephony, SMS and data connectivity between MSISDNs',
    color: '#0284c7', // sky-600
    bg: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
  },
  TRANSACTION: {
    label: 'Bank / UPI Transaction',
    description: 'Financial ledger transfers, remittances and UPI payments',
    color: '#16a34a', // green-600
    bg: 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800'
  },
  CO_OCCURRENCE: {
    label: 'Co-Occurrence Sighting',
    description: 'Multiple targets observed together in space and time',
    color: '#9333ea', // purple-600
    bg: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
  },
  FAMILY_OR_ASSOCIATE: {
    label: 'Family / Associate Link',
    description: 'Claimed kinship, criminal associate or syndicate membership',
    color: '#ea580c', // orange-600
    bg: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
  },
  OWNERSHIP: {
    label: 'Asset Ownership',
    description: 'Registered or claimed ownership of phone, vehicle or account',
    color: '#0d9488', // teal-600
    bg: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800'
  },
  PHYSICAL_PROXIMITY: {
    label: 'Physical Proximity (Tower/CCTV)',
    description: 'Person placed at specific geo-coordinate or cell sector',
    color: '#d97706', // amber-600
    bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  },
  PREDICTED_LINK: {
    label: 'AI Predicted Link (GDS)',
    description: 'Graph Data Science link prediction algorithm recommendation',
    color: '#e11d48', // rose-600
    bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
  }
};

export const EVIDENCE_SOURCE_CONFIG: Record<
  EvidenceSourceType,
  { label: string; iconName: string }
> = {
  FIR: { label: 'FIR / Police Complaint', iconName: 'FileText' },
  CDR: { label: 'CDR / Tower Dump', iconName: 'PhoneCall' },
  BANK_STATEMENT: { label: 'Bank Statement', iconName: 'CreditCard' },
  SURVEILLANCE: { label: 'CCTV & Surveillance', iconName: 'Video' },
  SOCIAL_MEDIA: { label: 'Social Media / OSINT', iconName: 'Share2' },
  CRIMINAL_DB: { label: 'CCTNS / Criminal DB', iconName: 'Database' },
  PHOTO: { label: 'Facial / Biometric Photo', iconName: 'Camera' }
};
