'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useImportCommit, useImportPreview, type HolderAccount, type ImportType, type Mapping } from '../../api/import';
import { IMPORT_FIELDS, TYPE_LABEL } from './import-fields';
import { PreviewTable } from './preview-table';

interface ImportPanelProps {
  caseId: string;
  file: { id: string; title: string; importType: ImportType | null; suggestedType?: ImportType };
  onClose: () => void;
}

const EMPTY_HOLDER = { accountNumber: '', ifsc: '', bankName: '', holderName: '' };
const HOLDER_FIELDS = [
  { key: 'accountNumber', label: 'Account number', required: true },
  { key: 'ifsc', label: 'IFSC', required: true },
  { key: 'bankName', label: 'Bank name', required: true },
  { key: 'holderName', label: 'Holder name (optional)', required: false },
] as const;

/** Check the columns of a table, then turn its rows into case records. Nothing is saved before "Import". */
export function ImportPanel({ caseId, file, onClose }: ImportPanelProps) {
  const [type, setType] = useState<ImportType | ''>(file.importType ?? file.suggestedType ?? '');
  const [mapping, setMapping] = useState<Mapping>({});
  const [changed, setChanged] = useState(false);
  const [holder, setHolder] = useState(EMPTY_HOLDER);
  const preview = useImportPreview(file.id);
  const commit = useImportCommit(caseId, file.id);

  function check(sourceType: ImportType, override?: Mapping) {
    preview.mutate(
      { sourceType, ...(override && { mapping: override }) },
      {
        onSuccess: (result) => {
          setMapping(override ?? result.profileMatch.suggestedMapping);
          setChanged(false);
        },
      },
    );
  }

  function chooseType(next: ImportType | '') {
    setType(next);
    setMapping({});
    preview.reset();
    commit.reset();
  }

  function chooseColumn(field: string, column: string) {
    const next = { ...mapping };
    if (column) next[field] = column;
    else delete next[field];
    setMapping(next);
    setChanged(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!type) return;
    const holderAccount: HolderAccount | undefined =
      type === 'BANK_STATEMENT'
        ? {
            accountNumber: holder.accountNumber.trim(),
            ifsc: holder.ifsc.trim().toUpperCase(),
            bankName: holder.bankName.trim(),
            ...(holder.holderName.trim() && { holderName: holder.holderName.trim() }),
          }
        : undefined;
    commit.mutate({ sourceType: type, mapping, ...(holderAccount && { holderAccount }) });
  }

  const result = preview.data;

  return (
    <section aria-label={`Import ${file.title}`} className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Import records from {file.title}</h3>
          <p className="text-sm text-muted-foreground">Check how the columns are read. Nothing is saved until you press Import.</p>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </div>

      {commit.data ? (
        <div role="status" className="rounded-md border p-3 text-sm">
          <p className="font-medium">
            Imported {commit.data.inserted} rows.
            {commit.data.skipped > 0 && ` ${commit.data.skipped} were already on record.`}
          </p>
          {commit.data.errorRows.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-muted-foreground">
              {commit.data.errorRows.slice(0, 10).map((row) => (
                <li key={row.rowNumber}>Row {row.rowNumber} was left out: {row.errors.join(', ')}</li>
              ))}
              {commit.data.errorRows.length > 10 && <li>And {commit.data.errorRows.length - 10} more rows left out.</li>}
            </ul>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            {file.importType === null && (
              <div className="space-y-1">
                <Label htmlFor="import-type">This file holds</Label>
                <NativeSelect id="import-type" value={type} onChange={(e) => chooseType(e.target.value as ImportType | '')}>
                  <NativeSelectOption value="">Choose...</NativeSelectOption>
                  <NativeSelectOption value="CDR">{TYPE_LABEL.CDR}</NativeSelectOption>
                  <NativeSelectOption value="BANK_STATEMENT">{TYPE_LABEL.BANK_STATEMENT}</NativeSelectOption>
                </NativeSelect>
                {file.suggestedType && (
                  <p className="text-xs text-muted-foreground">
                    Looks like {TYPE_LABEL[file.suggestedType].toLowerCase()}, from what is in the file. Check before importing.
                  </p>
                )}
              </div>
            )}
            <Button type="button" variant="outline" disabled={!type || preview.isPending} onClick={() => type && check(type, result ? mapping : undefined)}>
              {preview.isPending ? 'Checking...' : result ? 'Check again' : 'Check columns'}
            </Button>
          </div>

          {preview.error && <p role="alert" className="text-sm text-destructive">{preview.error.message}</p>}

          {result && type && (
            <>
              {result.profileMatch.needsMapping && (
                <p className="text-sm">The columns were not recognised. Choose which column holds each value.</p>
              )}
              <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <legend className="mb-2 text-sm font-medium">Columns</legend>
                {IMPORT_FIELDS[type].map((field) => (
                  <div key={field.key} className="space-y-1">
                    <Label htmlFor={`map-${field.key}`}>{field.label}</Label>
                    <NativeSelect id={`map-${field.key}`} value={mapping[field.key] ?? ''} onChange={(e) => chooseColumn(field.key, e.target.value)}>
                      <NativeSelectOption value="">Not in this file</NativeSelectOption>
                      {result.profileMatch.detectedHeaders.map((header) => (
                        <NativeSelectOption key={header} value={header}>{header}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                ))}
              </fieldset>

              <p className="text-sm">
                Checked the first {result.stats.totalRows} rows: {result.stats.validRows} can be read, {result.stats.errorRows} cannot.
              </p>
              {result.stats.errors.length > 0 && (
                <ul className="list-disc pl-5 text-sm text-destructive">
                  {result.stats.errors.slice(0, 5).map((row) => (
                    <li key={row.rowNumber}>Row {row.rowNumber}: {row.errors.join(', ')}</li>
                  ))}
                </ul>
              )}
              <PreviewTable preview={result} />

              {type === 'BANK_STATEMENT' && (
                <fieldset className="grid gap-3 sm:grid-cols-2">
                  <legend className="mb-2 text-sm font-medium">Account this statement belongs to</legend>
                  {HOLDER_FIELDS.map((field) => (
                    <div key={field.key} className="space-y-1">
                      <Label htmlFor={`holder-${field.key}`}>{field.label}</Label>
                      <Input
                        id={`holder-${field.key}`}
                        required={field.required}
                        value={holder[field.key]}
                        onChange={(e) => setHolder({ ...holder, [field.key]: e.target.value })}
                      />
                    </div>
                  ))}
                </fieldset>
              )}

              {commit.error && <p role="alert" className="text-sm text-destructive">{commit.error.message}</p>}
              {changed && <p className="text-sm">Press “Check again” to see the rows with your columns.</p>}
              <Button type="submit" disabled={changed || result.stats.validRows === 0 || commit.isPending}>
                {commit.isPending ? 'Importing...' : 'Import'}
              </Button>
            </>
          )}
        </form>
      )}
    </section>
  );
}
