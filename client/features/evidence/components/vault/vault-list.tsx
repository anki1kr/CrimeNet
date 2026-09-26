"use client";

import Image from 'next/image';


import React, { useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/sentinel/core/data-table";
import { ClassificationBadge } from "@/components/sentinel/core/classification-badge";
import { StatusPill } from "@/components/sentinel/core/status-pill";
import { ShieldAlert, Copy, FileText, Image as ImageIcon, Video, Music } from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { EvidenceItem } from "./vault-grid";

export interface VaultListProps {
  data: EvidenceItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: (selectAll: boolean) => void;
  onItemClick?: (item: EvidenceItem) => void;
}

const SourceIcon = ({ type, className }: { type: EvidenceItem["sourceType"]; className?: string }) => {
  switch (type) {
    case "DOCUMENT": return <FileText className={className} />;
    case "IMAGE": return <ImageIcon className={className} />;
    case "VIDEO": return <Video className={className} />;
    case "AUDIO": return <Music className={className} />;
    default: return <FileText className={className} />;
  }
};

export const VaultList: React.FC<VaultListProps> = ({ 
  data, 
  selectedIds, 
  onToggleSelect, 
  onSelectAll,
  onItemClick 
}) => {
  const columns: any[] = useMemo(() => [
    {
      id: "select",
      header: ({ table }: any) => (
        <Checkbox
          checked={data.length > 0 && selectedIds.size === data.length}
          onCheckedChange={(value) => onSelectAll(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }: any) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={selectedIds.has(row.original.id)}
            onCheckedChange={() => onToggleSelect(row.original.id)}
            aria-label="Select row"
          />
        </div>
      ),
    },
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }: any) => {
        const item = row.original;
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded overflow-hidden bg-muted flex-shrink-0 relative">
              <Image unoptimized fill 
                src={`/api/evidence/${item.id}/tile/1`} 
                alt="" 
                className={`w-full h-full object-cover ${item.quarantine ? 'grayscale blur-[1px]' : ''}`} 
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="flex flex-col max-w-[200px] sm:max-w-[300px]">
              <span className="font-medium truncate">{item.title}</span>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                <SourceIcon type={item.sourceType} className="w-3 h-3" />
                <span>{item.sourceType}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "classification",
      header: "Classification",
      cell: ({ row }: any) => <ClassificationBadge level={row.original.classification} />
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: any) => <StatusPill status={row.original.status} label={row.original.status} />
    },
    {
      id: "indicators",
      header: "Indicators",
      cell: ({ row }: any) => {
        const item = row.original;
        return (
          <div className="flex items-center gap-2">
            {item.quarantine && (
              <div className="bg-threat/10 text-threat px-2 py-0.5 rounded flex items-center gap-1 text-xs font-medium">
                <ShieldAlert className="w-3 h-3" />
                <span>Quarantine</span>
              </div>
            )}
            {item.duplicates > 0 && (
              <div className="bg-muted text-muted-foreground px-2 py-0.5 rounded flex items-center gap-1 text-xs font-medium">
                <Copy className="w-3 h-3" />
                <span>{item.duplicates}</span>
              </div>
            )}
          </div>
        );
      }
    },
    {
      accessorKey: "uploadedAt",
      header: "Uploaded",
      cell: ({ getValue }: any) => {
        const date = new Date(getValue());
        return <span className="text-sm text-muted-foreground">{date.toLocaleDateString()}</span>;
      }
    }
  ], [data.length, selectedIds, onSelectAll, onToggleSelect]);

  return (
    <div className="w-full h-full flex flex-col min-h-[400px]">
      <DataTable 
        data={data} 
        columns={columns} 
        onRowClick={onItemClick} 
        className="flex-1"
      />
    </div>
  );
};