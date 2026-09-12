"use client";

import React, { useState } from "react";
import { FileUploader } from "./file-uploader";
import { CategorizedFileList } from "./categorized-file-list";
import { Button } from "@/components/ui/button";
import { Send, Loader2, FileUp } from "lucide-react";
import { toast } from "sonner"; // Assuming sonner is installed for toasts (shadcn default)

export function DashboardView() {
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const handleFilesSelected = (newFiles: File[]) => {
    setFiles((prev) => {
      // Prevent duplicates based on file name
      const existingNames = new Set(prev.map((f) => f.name));
      const uniqueNewFiles = newFiles.filter((f) => !existingNames.has(f.name));
      return [...prev, ...uniqueNewFiles];
    });
  };

  const handleRemoveFile = (fileName: string) => {
    setFiles((prev) => prev.filter((f) => f.name !== fileName));
  };

  const handleSendFiles = async () => {
    if (files.length === 0) return;

    setIsUploading(true);

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        // TODO: replace these hardcoded values with actual case selection UI
        formData.append("caseId", "PLACEHOLDER_CASE_ID");
        formData.append("sourceType", "FIR");

        const response = await fetch("/api/evidence/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({ message: "Upload failed" }));
          throw new Error(err.message ?? "Failed to upload files");
        }
      }

      toast.success(`${files.length} file(s) queued for processing!`);
      setFiles([]);
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error instanceof Error ? error.message : "An error occurred while uploading.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Upload Center</h1>
          <p className="text-muted-foreground">
            Securely upload and manage your documents and media files.
          </p>
        </div>
        
        <Button 
          onClick={handleSendFiles} 
          disabled={files.length === 0 || isUploading}
          className="w-full md:w-auto transition-all shadow-sm group"
          size="lg"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Send className="w-4 h-4 mr-2 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              Send {files.length > 0 ? `(${files.length})` : "Files"}
            </>
          )}
        </Button>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        <div className="xl:col-span-12 space-y-6">
          <div className="bg-card rounded-xl border shadow-sm p-1">
            <FileUploader onFilesSelected={handleFilesSelected} />
          </div>

          {files.length > 0 ? (
            <div className="p-6 bg-card/50 rounded-xl border border-dashed shadow-sm">
              <div className="flex items-center gap-2 mb-6 text-lg font-medium">
                <FileUp className="w-5 h-5 text-primary" />
                <h2>Selected Files</h2>
              </div>
              <CategorizedFileList files={files} onRemoveFile={handleRemoveFile} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-xl bg-muted/20 text-muted-foreground">
              <FileUp className="w-12 h-12 mb-4 opacity-20" />
              <p>No files selected yet</p>
              <p className="text-sm">Select files above to see them organized here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
