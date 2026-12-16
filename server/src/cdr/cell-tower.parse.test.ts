import { describe, expect, it } from 'bun:test';
import { parseCsv } from './cell-tower.service.js';

describe('tower file parsing', () => {
  it('reads either column spelling and counts the rows it cannot use', () => {
    const { rows, dropped } = parseCsv('cell_id,LAC,lat,lon\n101,7,19.07,72.87\n,7,1,1\n');
    expect(rows.map((r) => [r.cellId, r.lac, r.lng])).toEqual([['101', '7', 72.87]]);
    expect(dropped).toBe(1);
  });

  it('keeps nothing from a file with other headers, and says how much it dropped', () => {
    expect(parseCsv('tower,area\n101,7\n')).toEqual({ rows: [], dropped: 1 });
  });
});
