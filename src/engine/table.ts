export type Cell = string | number | boolean | null;
export interface Table { name: string; columns: string[]; rows: Cell[][]; note?: string }
export const MAX_ROWS = 300000;
/** RFC 4180 parser with quoted fields. The delimiter is detected from the first lines when not given. */
export function parseCsv(text: string, name = 'table', delim?: string): Table {
  text = text.replace(/^\ufeff/, ''); const head = text.slice(0, 5000).split(/\r?\n/).filter(Boolean).slice(0, 5);
  const d = delim ?? [',', '\t', ';', '|'].map(c => [c, Math.min(...head.map(l => l.split(c).length))] as const).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
  const rows: string[][] = []; let row: string[] = [], f = '', q = false, cut = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') q = true; else if (c === d) { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; if (rows.length > MAX_ROWS) { cut = true; break; } } else f += c; }
  if (f !== '' || row.length) { row.push(f); if (row.length > 1 || row[0] !== '') rows.push(row); }
  return fromRows(rows, name, [q && 'A quoted field was never closed.', cut && `Only the first ${MAX_ROWS.toLocaleString('en')} rows were read.`].filter(Boolean).join(' '));
}
export function fromRows(rows: Cell[][], name: string, note = ''): Table {
  const h = rows[0] ?? [], w = Math.max(0, ...rows.slice(0, 1000).map(r => r.length)), seen = new Map<string, number>(), ragged = rows.filter(r => r.length !== h.length).length;
  const columns = Array.from({ length: Math.max(w, h.length) }, (_, i) => { let c = String(h[i] ?? '').trim() || `column_${i + 1}`; const k = seen.get(c) ?? 0; seen.set(c, k + 1); if (k) c += `_${k + 1}`; return c; });
  return { name, columns, rows: rows.slice(1).map(r => columns.map((_, i) => r[i] ?? null)), note: [note, ragged ? `${ragged} row${ragged > 1 ? 's have' : ' has'} a different number of fields than the header.` : ''].filter(Boolean).join(' ') || undefined };
}
export const fromObjects = (o: Record<string, unknown>[], name: string): Table => { const cols = [...new Set(o.slice(0, 5000).flatMap(x => Object.keys(x ?? {})))]; return { name, columns: cols, rows: o.slice(0, MAX_ROWS).map(x => cols.map(c => { const v = x?.[c]; return v === undefined || v === null ? null : typeof v === 'number' || typeof v === 'boolean' ? v : typeof v === 'bigint' ? Number(v) : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v); })) }; };
export const NA = /^(?:|na|n\/a|nan|null|none|missing|\.|-|--|#n\/a)$/i;
export const isNa = (v: Cell): boolean => v === null || (typeof v === 'number' ? Number.isNaN(v) : typeof v === 'string' && NA.test(v.trim()));
export const toNum = (v: Cell): number => typeof v === 'number' ? v : typeof v === 'boolean' ? +v : v === null ? NaN : /^\s*[-+]?(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d+)?(?:e[-+]?\d+)?\s*$/i.test(v) && /\d/.test(v) ? Number(v.replace(/,/g, '')) : NaN;
/** Spreadsheet programs run cells that start with these characters as formulas. */
export const csvCell = (v: unknown): string => { let s = v === null || v === undefined ? '' : String(v); if (/^[=@\t\r]/.test(s) || /^[+-](?![\d.]*$)/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows: unknown[][]): string => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
