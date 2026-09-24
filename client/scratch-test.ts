import {
  useLegacyTable as useTable,
  getCoreRowModel,
  flexRender,
  type LegacyColumnDef as ColumnDef,
} from '@tanstack/react-table/legacy';
import type { AuditLogEntry } from './features/security/components/explorer/types.js';

export function testTable(data: AuditLogEntry[], columns: ColumnDef<AuditLogEntry, any>[]) {
  const table = useTable<AuditLogEntry>({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const { rows } = table.getRowModel();
  const row = rows[0];
  if (row) {
    console.log(row.original.action);
    console.log(row.getVisibleCells());
  }
  return table;
}
