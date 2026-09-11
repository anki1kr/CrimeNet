"use client";

import React, { useMemo } from "react";
import { X, FileText, Image as ImageIcon, FileCode, FileArchive, File } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CategorizedFileListProps {
  files: File[];
  onRemoveFile: (fileName: string) => void;
}

export function CategorizedFileList({ files, onRemoveFile }: CategorizedFileListProps) {
  // Group files by their extension
  const groupedFiles = useMemo(() => {
    const groups: Record<string, File[]> = {};
    files.forEach((file) => {
      const extensionMatch = file.name.match(/\.([^.]+)$/);
      const ext = extensionMatch ? extensionMatch[1].toLowerCase() : "unknown";
      
      if (!groups[ext]) {
        groups[ext] = [];
      }
      groups[ext].push(file);
    });
    return groups;
  }, [files]);

  if (files.length === 0) {
    return null;
  }

  const getIconForExtension = (ext: string) => {
    switch (ext) {
      case "pdf":
      case "doc":
      case "docx":
      case "txt":
        return <FileText className="w-5 h-5 text-blue-500" />;
      case "jpg":
      case "jpeg":
      case "png":
      case "svg":
      case "gif":
        return <ImageIcon className="w-5 h-5 text-emerald-500" />;
      case "json":
      case "js":
      case "ts":
      case "tsx":
      case "html":
      case "css":
        return <FileCode className="w-5 h-5 text-amber-500" />;
      case "zip":
      case "rar":
      case "tar":
      case "gz":
        return <FileArchive className="w-5 h-5 text-rose-500" />;
      default:
        return <File className="w-5 h-5 text-slate-500" />;
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="w-full space-y-6">
      {Object.entries(groupedFiles).map(([ext, groupFiles]) => (
        <div key={ext} className="flex flex-col space-y-3">
          <div className="flex items-center space-x-2 border-b pb-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <span className="bg-muted px-2 py-0.5 rounded-md text-foreground">.{ext}</span> 
              <span>({groupFiles.length})</span>
            </h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {groupFiles.map((file) => (
              <div 
                key={file.name} 
                className="group relative flex items-center gap-3 p-3 border rounded-lg bg-card text-card-foreground shadow-sm transition-all hover:shadow-md"
              >
                <div className="p-2 bg-muted rounded-md flex-shrink-0">
                  {getIconForExtension(ext)}
                </div>
                <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
                  <span className="text-sm font-medium truncate">{file.name}</span>
                  <span className="text-xs text-muted-foreground">{formatSize(file.size)}</span>
                </div>
                
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onRemoveFile(file.name)}
                >
                  <X className="h-4 w-4" />
                  <span className="sr-only">Remove file</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
