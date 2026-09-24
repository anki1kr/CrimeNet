import { stockFeatures, useTable, type ColumnDef } from '@tanstack/react-table';
import type { AuditLogEntry } from '../client/features/security/components/explorer/types.js';

export function testTable(data: AuditLogEntry[], columns: ColumnDef<any, any>[]) {
  const table = useTable<typeof stockFeatures, AuditLogEntry>({
    features: stockFeatures,
    columns,
    data,
  });

  const { rows } = table.getRowModel();
  const row = rows[0];
  if (row) {
    console.log(row.original.action);
  }
}
