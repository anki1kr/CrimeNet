"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, CheckCircle, ArrowRight } from "lucide-react";

interface ImportWizardProps {
  evidenceId: string;
  fileType: "cdr" | "bank";
  onComplete?: () => void;
}

type ColumnMapping = Record<string, string>;

const CDR_COLUMNS = ["caller_number", "receiver_number", "timestamp", "duration", "cell_tower_id"];
const BANK_COLUMNS = ["account_number", "transaction_date", "amount", "description", "reference"];

export function ImportWizard({ evidenceId, fileType, onComplete }: ImportWizardProps) {
  const [step, setStep] = useState<"mapping" | "preview" | "done">("mapping");
  const [mapping, setMapping] = useState<ColumnMapping>({});
  
  // Mock file columns that were parsed from the header row
  const fileColumns = ["Col A (Phone)", "Col B (Target)", "Col C (Time)", "Col D (Secs)", "Col E (Tower)"];
  const targetColumns = fileType === "cdr" ? CDR_COLUMNS : BANK_COLUMNS;

  const previewMutation = useMutation({
    mutationFn: async (currentMapping: ColumnMapping) => {
      // Real app: POST /api/evidence/:id/import/preview
      // return fetch(`/api/evidence/${evidenceId}/import/preview`, { method: 'POST', body: JSON.stringify(currentMapping) })
      return new Promise<any[]>((resolve) => setTimeout(() => resolve([
        { caller_number: "9876543210", receiver_number: "1234567890", timestamp: "2026-09-24T10:00:00Z", duration: "120", cell_tower_id: "TWR-01" },
        { caller_number: "9876543210", receiver_number: "5555555555", timestamp: "2026-09-24T10:05:00Z", duration: "45", cell_tower_id: "TWR-01" },
      ]), 1000));
    },
    onSuccess: () => setStep("preview")
  });

  const commitMutation = useMutation({
    mutationFn: async () => {
      // Real app: POST /api/evidence/:id/import/commit
      return new Promise((resolve) => setTimeout(resolve, 1500));
    },
    onSuccess: () => {
      setStep("done");
      onComplete?.();
    }
  });

  const handleMappingChange = (fileCol: string, targetCol: string) => {
    setMapping(prev => ({ ...prev, [fileCol]: targetCol }));
  };

  if (step === "done") {
    return (
      <Card>
        <CardContent className="pt-6 flex flex-col items-center justify-center space-y-4">
          <CheckCircle className="h-12 w-12 text-green-500" />
          <h3 className="text-xl font-semibold">Import Complete</h3>
          <p className="text-muted-foreground text-center">Data has been successfully imported and indexed.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>{fileType === "cdr" ? "Call Data Record" : "Bank Statement"} Import</CardTitle>
        <CardDescription>
          {step === "mapping" ? "Map the columns from your file to the system fields." : "Preview the first few rows before committing."}
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        {step === "mapping" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 font-medium mb-2 px-2">
              <div>File Column</div>
              <div>System Field</div>
            </div>
            {fileColumns.map(fileCol => (
              <div key={fileCol} className="grid grid-cols-2 gap-4 items-center bg-muted/30 p-2 rounded-md">
                <div className="text-sm">{fileCol}</div>
                <Select 
                  value={mapping[fileCol] || ""} 
                  onValueChange={(val) => handleMappingChange(fileCol, val as string)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a field..." />
                  </SelectTrigger>
                  <SelectContent>
                    {targetColumns.map(col => (
                      <SelectItem key={col} value={col}>{col}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        )}

        {step === "preview" && (
          <div className="border rounded-md overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  {targetColumns.map(col => (
                    <TableHead key={col}>{col}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewMutation.data?.map((row, i) => (
                  <TableRow key={i}>
                    {targetColumns.map(col => (
                      <TableCell key={col}>{row[col] || "-"}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex justify-between">
        {step === "preview" ? (
          <>
            <Button variant="outline" onClick={() => setStep("mapping")} disabled={commitMutation.isPending}>
              Back to Mapping
            </Button>
            <Button onClick={() => commitMutation.mutate()} disabled={commitMutation.isPending}>
              {commitMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Commit Import
            </Button>
          </>
        ) : (
          <>
            <div /> {/* spacer */}
            <Button 
              onClick={() => previewMutation.mutate(mapping)} 
              disabled={previewMutation.isPending || Object.keys(mapping).length === 0}
            >
              {previewMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              Preview
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
