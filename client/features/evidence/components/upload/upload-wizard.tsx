"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { UploadCloud, X, Check, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProcessingRing, ProcessingStatus } from "./processing-ring";

type UploadStage = {
  id: string;
  name: string;
  status: "pending" | "active" | "completed" | "failed";
  progress?: number;
};

type FileEntry = {
  id: string; // temp or real id
  file: File;
  evidenceId?: string; // set after initial upload
  status: ProcessingStatus;
  uploadProgress: number;
  error?: string; // e.g. spoof, infected, duplicate
  sourceTypeSuggestion?: string;
  sourceTypeConfirmed?: boolean;
};

// Mock function representing the actual upload endpoint
async function uploadFileInitial(file: File): Promise<{ evidenceId: string; suggestion?: string; error?: string }> {
  // In a real app, this uses FormData and POSTs to /api/evidence
  const formData = new FormData();
  formData.append("file", file);
  
  // Fake response for UI purposes
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // Simulate random error
      if (file.name.includes("virus")) {
        return reject(new Error("Infected file detected"));
      }
      resolve({
        evidenceId: `ev_${Math.random().toString(36).slice(2, 9)}`,
        suggestion: file.type.includes("image") ? "Bodycam Video" : "Document",
      });
    }, 1000);
  });
}

function FileItem({ 
  entry, 
  onConfirmSource 
}: { 
  entry: FileEntry; 
  onConfirmSource: (id: string, type: string) => void;
}) {
  // Poll timeline if we have an evidenceId and it's processing
  const { data: timeline } = useQuery({
    queryKey: ["evidence-timeline", entry.evidenceId],
    queryFn: async () => {
      // Real app: const res = await fetch(`/api/evidence/${entry.evidenceId}/timeline`);
      // return res.json();
      return {
        stages: [
          { id: "1", name: "Virus Scan", status: "completed" },
          { id: "2", name: "Hashing", status: "completed" },
          { id: "3", name: "Extract Metadata", status: entry.status === "processing" ? "active" : "pending" },
        ] as UploadStage[]
      };
    },
    enabled: !!entry.evidenceId && (entry.status === "processing" || entry.status === "queued"),
    refetchInterval: 2000,
  });

  return (
    <Card className="mb-4">
      <CardContent className="p-4 flex items-start gap-4">
        <ProcessingRing 
          status={entry.status} 
          progress={entry.uploadProgress < 100 ? entry.uploadProgress : undefined} 
          size={40} 
        />
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm truncate">{entry.file.name}</h4>
            <span className="text-xs text-muted-foreground">
              {(entry.file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          </div>

          {entry.error ? (
            <div className="flex items-center text-destructive text-sm mt-1 gap-1">
              <AlertCircle size={14} />
              <span>{entry.error}</span>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {/* Stages Timeline */}
              {timeline?.stages && timeline.stages.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  {timeline.stages.map((stage, idx) => (
                    <React.Fragment key={stage.id}>
                      <span className={
                        stage.status === "completed" ? "text-green-600" :
                        stage.status === "active" ? "text-blue-600 font-medium" :
                        "text-muted-foreground"
                      }>
                        {stage.name}
                      </span>
                      {idx < timeline.stages.length - 1 && <span className="text-muted-foreground">-</span>}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {/* Source Type Suggestion */}
              {entry.sourceTypeSuggestion && !entry.sourceTypeConfirmed && (
                <div className="flex items-center gap-2 bg-muted/50 p-2 rounded-md">
                  <span className="text-xs font-medium">Suggested type:</span>
                  <Badge variant="outline">{entry.sourceTypeSuggestion}</Badge>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="h-6 px-2 text-xs ml-auto"
                    onClick={() => onConfirmSource(entry.id, entry.sourceTypeSuggestion!)}
                  >
                    Confirm
                  </Button>
                </div>
              )}
              {entry.sourceTypeConfirmed && (
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Check size={12} className="text-green-500" />
                  Type confirmed as <span className="font-medium">{entry.sourceTypeSuggestion}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function UploadWizard() {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<FileEntry[]>([]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processNewFiles = (newFiles: File[]) => {
    const entries: FileEntry[] = newFiles.map(file => ({
      id: Math.random().toString(36).slice(2, 9),
      file,
      status: "queued",
      uploadProgress: 0,
    }));

    setFiles(prev => [...prev, ...entries]);

    // Kick off upload for each
    entries.forEach(entry => {
      // Simulate upload progress
      setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: "processing", uploadProgress: 50 } : f));
      
      uploadFileInitial(entry.file)
        .then(res => {
          setFiles(prev => prev.map(f => f.id === entry.id ? {
            ...f,
            uploadProgress: 100,
            evidenceId: res.evidenceId,
            sourceTypeSuggestion: res.suggestion,
            status: "needs_review" // waiting for type confirmation
          } : f));
        })
        .catch(err => {
          let errorMsg = "Upload failed";
          if (err.message.includes("Infected")) errorMsg = "Infected file detected (Spoof/Malware)";
          if (err.message.includes("Duplicate")) errorMsg = "Duplicate file";
          
          setFiles(prev => prev.map(f => f.id === entry.id ? {
            ...f,
            status: "failed",
            error: errorMsg
          } : f));
        });
    });
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processNewFiles(Array.from(e.dataTransfer.files));
    }
  }, []);

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processNewFiles(Array.from(e.target.files));
    }
  };

  const confirmSource = (id: string, type: string) => {
    setFiles(prev => prev.map(f => f.id === id ? {
      ...f,
      sourceTypeConfirmed: true,
      status: "complete"
    } : f));
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6">
      <div 
        className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer ${
          isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
        }`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => document.getElementById('file-upload-input')?.click()}
      >
        <UploadCloud className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-1">Drag and drop files here</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Support for video, audio, documents, and CDR archives
        </p>
        <Button variant="outline" onClick={(e) => { e.stopPropagation(); document.getElementById('file-upload-input')?.click(); }}>
          Select Files
        </Button>
        <input 
          id="file-upload-input" 
          type="file" 
          multiple 
          className="hidden" 
          onChange={onFileSelect} 
        />
      </div>

      {files.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-semibold text-lg">Upload Queue</h3>
          {files.map(file => (
            <FileItem 
              key={file.id} 
              entry={file} 
              onConfirmSource={confirmSource} 
            />
          ))}
        </div>
      )}
    </div>
  );
}
