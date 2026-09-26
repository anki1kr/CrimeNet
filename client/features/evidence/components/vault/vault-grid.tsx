"use client";

import Image from 'next/image';


import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { ClassificationBadge, ClassificationType } from "@/components/sentinel/core/classification-badge";
import { StatusPill, StatusVariant } from "@/components/sentinel/core/status-pill";
import { Copy, ShieldAlert, FileText, Image as ImageIcon, Video, Music } from "lucide-react";
import { motion } from "motion/react";

export interface EvidenceItem {
  id: string;
  title: string;
  sourceType: "DOCUMENT" | "IMAGE" | "VIDEO" | "AUDIO";
  classification: ClassificationType;
  status: StatusVariant;
  duplicates: number;
  quarantine: boolean;
  occurredAt: string;
  uploadedAt: string;
}

export interface VaultGridProps {
  data: EvidenceItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onItemClick?: (item: EvidenceItem) => void;
}

const SourceIcon = ({ type, className }: { type: EvidenceItem["sourceType"]; className?: string }) => {
  switch (type) {
    case "DOCUMENT":
      return <FileText className={className} />;
    case "IMAGE":
      return <ImageIcon className={className} />;
    case "VIDEO":
      return <Video className={className} />;
    case "AUDIO":
      return <Music className={className} />;
    default:
      return <FileText className={className} />;
  }
};

export const VaultGrid: React.FC<VaultGridProps> = ({ data, selectedIds, onToggleSelect, onItemClick }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 p-4">
      {data.map((item) => {
        const isSelected = selectedIds.has(item.id);
        
        return (
          <motion.div
            key={item.id}
            layout
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            <Card 
              className={`relative overflow-hidden cursor-pointer border-2 transition-all ${
                isSelected ? "border-primary shadow-md shadow-primary/20" : "border-transparent hover:border-border"
              } ${item.quarantine ? "ring-2 ring-threat/50" : ""}`}
              onClick={() => onItemClick?.(item)}
            >
              <div className="absolute top-2 left-2 z-10" onClick={(e) => e.stopPropagation()}>
                <Checkbox 
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelect(item.id)}
                  className={isSelected ? "bg-primary border-primary" : "bg-background/80 backdrop-blur"}
                />
              </div>

              {item.quarantine && (
                <div className="absolute top-2 right-2 z-10">
                  <div className="bg-threat/90 text-threat-foreground p-1.5 rounded-full backdrop-blur-sm shadow-sm" title="Quarantined">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                </div>
              )}

              <CardContent className="p-0 relative aspect-square bg-muted/20 flex items-center justify-center overflow-hidden">
                {/* secure tile proxy */}
                <Image unoptimized fill 
                  src={`/api/evidence/${item.id}/tile/1`} 
                  alt={item.title}
                  className={`w-full h-full object-cover transition-transform duration-300 ${item.quarantine ? "grayscale blur-[2px]" : "hover:scale-105"}`}
                  onError={(e) => {
                    // Fallback if image fails to load
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement?.classList.add('bg-muted');
                  }}
                />
                
                {/* Source Type Chip */}
                <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1.5 bg-background/90 backdrop-blur text-foreground px-2 py-1 rounded-md text-xs font-medium shadow-sm border border-border/50">
                  <SourceIcon type={item.sourceType} className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{item.sourceType}</span>
                </div>

                {/* Duplicates indicator */}
                {item.duplicates > 0 && (
                  <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 bg-background/90 backdrop-blur text-foreground px-2 py-1 rounded-md text-xs font-medium shadow-sm border border-border/50" title={`${item.duplicates} Duplicates`}>
                    <Copy className="w-3 h-3 text-muted-foreground" />
                    <span>+{item.duplicates}</span>
                  </div>
                )}
              </CardContent>

              <div className="p-3 bg-card border-t flex flex-col gap-2">
                <h3 className="font-semibold text-sm truncate" title={item.title}>
                  {item.title}
                </h3>
                <div className="flex items-center justify-between mt-1">
                  <ClassificationBadge level={item.classification} />
                  <StatusPill status={item.status} label={item.status} />
                </div>
              </div>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};