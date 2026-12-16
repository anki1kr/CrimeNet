import type { AccessRequestItemData } from './types';

export const shortId = (id: string) => id.slice(-6).toUpperCase();

export const humanize = (value: string) => value.replace(/_/g, ' ');

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? size : size.toFixed(1)} ${units[unit]}`;
}

export function caseLabel(ref: { firNumber: string; firYear: number } | null): string {
  return ref ? `${ref.firNumber} / ${ref.firYear}` : '—';
}

/** Items the server still accepts a decision for. */
export function isOpen(item: AccessRequestItemData): boolean {
  return item.status === 'PENDING' || item.status === 'INFO_REQUESTED';
}
