/** A number as printed: its value and the interval of unrounded values that print the same way. */
export interface Printed { raw: string; value: number; lo: number; hi: number; decimals: number }
export type Range = [number, number];

const clean = (s: string) => s.trim().replace(/[\u2212\u2013\u2012]/g, '-').replace(/\u00a0/g, ' ').replace(/^\+/, '').replace(/(\d)[, ](?=\d{3}(\D|$))/g, '$1');
export function printed(s: string | number): Printed | null {
  const raw = String(s).trim(); let t = clean(raw).replace(/%$/, '');
  const m = /^(-?)(\d*)(?:\.(\d*))?(?:[eE]([-+]?\d+))?$/.exec(t); if (!m || (!m[2] && !m[3])) return null;
  const value = Number(t); if (!Number.isFinite(value)) return null;
  const decimals = (m[3] ?? '').length, half = 0.5 * Math.pow(10, Number(m[4] ?? 0) - decimals);
  return { raw, value, lo: value - half, hi: value + half, decimals };
}
/** An integer count is exact, not rounded. */
export const exact = (v: number): Printed => ({ raw: String(v), value: v, lo: v, hi: v, decimals: 0 });
export const overlap = (a: Range, b: Range): boolean => { const e = 1e-9 * Math.max(1e-6, Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])); return a[0] <= b[1] + e && b[0] <= a[1] + e; };
export const gap = (a: Range, b: Range): number => overlap(a, b) ? 0 : a[0] > b[1] ? a[0] - b[1] : b[0] - a[1];
export const roundsTo = (x: number, p: Printed): boolean => overlap([x, x], [p.lo, p.hi]);
export const divR = (a: Range, b: Range): Range => { if (b[0] <= 0 && b[1] >= 0) return [-Infinity, Infinity]; const q = [a[0] / b[0], a[0] / b[1], a[1] / b[0], a[1] / b[1]]; return [Math.min(...q), Math.max(...q)]; };
export const r = (p: Printed): Range => [p.lo, p.hi];

export function fmt(x: number, d = 4): string {
  if (Number.isNaN(x)) return 'not defined'; if (x === Infinity) return '∞'; if (x === -Infinity) return '−∞'; if (x === 0) return '0';
  const a = Math.abs(x); const s = a < 1e-4 || a >= 1e9 ? x.toExponential(2) : Number.isInteger(x) ? String(x) : a >= 1000 ? x.toFixed(2) : x.toFixed(d);
  return s.replace('-', '−').replace(/e−?([+]?)(\d+)/, m => m);
}
export const fmtP = (p: number): string => Number.isNaN(p) ? 'not defined' : p === 0 ? 'below 1e-300' : p < 1e-4 ? p.toExponential(2).replace('-', '−') : p.toFixed(p < 0.001 ? 5 : 4);
export const fmtR = (x: Range, f = fmt): string => `${f(x[0])} to ${f(x[1])}`;
