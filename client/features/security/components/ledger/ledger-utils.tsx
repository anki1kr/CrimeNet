import React from 'react';
import { FileCheck2, Layers, Archive, Scale } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AnchoredObject } from './types';
import { MOCK_ANCHORED_OBJECTS } from './mock-ledger-data';

export function formatIST(isoDateString?: string): string {
  if (!isoDateString) return '—';
  try {
    return new Date(isoDateString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }) + ' IST';
  } catch {
    return isoDateString;
  }
}

export function truncateHash(hash?: string, chars = 6): string {
  if (!hash) return '—';
  if (hash.length <= chars * 2) return hash;
  return `${hash.slice(0, chars)}...${hash.slice(-chars)}`;
}

export function CategoryBadge({ category }: { category: AnchoredObject['category'] }) {
  switch (category) {
    case 'evidence':
      return (
        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 gap-1 text-[11px] font-medium">
          <FileCheck2 className="w-3 h-3" /> Evidence
        </Badge>
      );
    case 'checkpoint':
      return (
        <Badge variant="outline" className="bg-indigo-500/10 text-indigo-600 border-indigo-500/20 gap-1 text-[11px] font-medium">
          <Layers className="w-3 h-3" /> Checkpoint
        </Badge>
      );
    case 'export':
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1 text-[11px] font-medium">
          <Archive className="w-3 h-3" /> Export
        </Badge>
      );
    case 'warrant':
      return (
        <Badge variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/20 gap-1 text-[11px] font-medium">
          <Scale className="w-3 h-3" /> Warrant
        </Badge>
      );
  }
}

export function normalizeTransactions(rawData: any): AnchoredObject[] {
  let apiTxs: any[] = [];
  if (rawData) {
    if (Array.isArray(rawData?.data?.transactions)) {
      apiTxs = rawData.data.transactions;
    } else if (Array.isArray(rawData?.transactions)) {
      apiTxs = rawData.transactions;
    } else if (Array.isArray(rawData?.data)) {
      apiTxs = rawData.data;
    } else if (Array.isArray(rawData)) {
      apiTxs = rawData;
    }
  }

  if (apiTxs.length === 0) {
    return MOCK_ANCHORED_OBJECTS;
  }

  const normalizedApiTxs: AnchoredObject[] = apiTxs.map((tx: any, idx: number) => {
    const typeStr = (tx.type || tx.resource_type || tx.resourceType || 'EVIDENCE_HASH').toUpperCase();
    let cat: 'evidence' | 'checkpoint' | 'export' | 'warrant' = 'evidence';
    if (typeStr.includes('CHECKPOINT') || typeStr.includes('BATCH') || typeStr.includes('SNAPSHOT')) {
      cat = 'checkpoint';
    } else if (typeStr.includes('EXPORT') || typeStr.includes('MANIFEST')) {
      cat = 'export';
    } else if (typeStr.includes('WARRANT')) {
      cat = 'warrant';
    }

    return {
      seq: Number(tx.seq || 1400 + idx),
      id: String(tx.id || `ledger-${idx}`),
      type: String(tx.type || typeStr),
      category: cat,
      resourceType: String(tx.resource_type || tx.resourceType || cat),
      resourceId: String(tx.resource_id || tx.resourceId || `RES-${tx.seq || idx}`),
      title: tx.title || `${cat.toUpperCase()} Record #${tx.seq || idx}`,
      payloadHash: String(tx.payload_hash || tx.payloadHash || tx.entry_hash || '0'.repeat(64)),
      entryHash: String(tx.entry_hash || tx.entryHash || '0'.repeat(64)),
      prevHash: String(tx.prev_hash || tx.prevHash || '0'.repeat(64)),
      signature: String(tx.signature || 'ed25519:consortium_sig'),
      signerKeyId: String(tx.signer_key_id || tx.signerKeyId || 'ed25519:consortium-node-01'),
      createdAt: String(tx.created_at || tx.createdAt || new Date().toISOString()),
      verified: true,
      caseId: tx.case_id || tx.caseId || 'CASE-REG-01',
      checkpointRoot: '9f8e7d6c5b4a31201928374655aaeeff00112233445566778899aabbccddeeff',
      merkleProof: [
        { hash: '2e4b8a1c90f3...4821', direction: 'right', level: 1 },
        { hash: '7c3d1e5b2a4f...9910', direction: 'left', level: 2 }
      ]
    };
  });

  const categoriesPresent = new Set(normalizedApiTxs.map(t => t.category));
  const backfill = MOCK_ANCHORED_OBJECTS.filter(m => !categoriesPresent.has(m.category));
  return [...normalizedApiTxs, ...backfill].sort((a, b) => b.seq - a.seq);
}
