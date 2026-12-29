import { isNa, toNum } from './table.ts';
import type { Cell, Table } from './table.ts';
import { fmt } from './num.ts';
import { finding } from './types.ts';
import type { Finding } from './types.ts';

export type ColType = 'number' | 'category' | 'text' | 'date' | 'boolean' | 'identifier' | 'empty';
export interface ColumnInfo { name: string; type: ColType; n: number; missing: number; unique: number; mean?: number; sd?: number; min?: number; q1?: number; median?: number; q3?: number; max?: number; skew?: number; outliers?: number; hist?: { lo: number; width: number; counts: number[] }; top?: [string, number][]; sensitive?: string; issues: string[] }
export interface DataAudit { name: string; rows: number; cols: number; columns: ColumnInfo[]; duplicates: { extra: number; groups: number; example: number[] }; missingCells: number; missMatrix: number[][]; corr: { names: string[]; r: (number | null)[][] }; findings: Finding[] }

const SENS: [string, RegExp, RegExp | null][] = [
  ['email address', /e-?mail/i, /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i], ['phone number', /phone|mobile|\btel\b/i, /^\+?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}$/], ['government ID', /\bssn\b|social.?security|passport|aadhaar|national.?id/i, /^\d{3}-\d{2}-\d{4}$/], ['person name', /^(?:first|last|full|sur|given|family)[_ ]?name$|^(?:patient|participant|respondent)[_ ]?name$/i, null], ['home address', /street|home.?address|^address/i, null], ['date of birth', /birth.?date|date.?of.?birth|\bdob\b/i, null], ['IP address', /ip.?addr/i, /^(?:\d{1,3}\.){3}\d{1,3}$/], ['precise location', /^(?:lat|latitude|lon|lng|longitude)$/i, null],
];
export const quantile = (s: number[], p: number): number => { if (!s.length) return NaN; const h = (s.length - 1) * p, i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] ?? s[i]) - s[i]); };
export const mean = (a: number[]): number => { let s = 0; for (const x of a) s += x; return s / a.length; };
export const variance = (a: number[]): number => { const m = mean(a); let s = 0, c = 0; for (const x of a) { s += (x - m) ** 2; c += x - m; } return a.length > 1 ? (s - c * c / a.length) / (a.length - 1) : NaN; };
export function pearson(x: number[], y: number[]): number { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const u = x[i] - mx, v = y[i] - my; a += u * v; b += u * u; c += v * v; } return b > 0 && c > 0 ? Math.max(-1, Math.min(1, a / Math.sqrt(b * c))) : NaN; }
/** Accepts ISO and slash dates that exist in the calendar. */
export function parseDate(s: string): Date | null | 'invalid' {
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(s), y, mo, d; if (m) [y, mo, d] = [+m[1], +m[2], +m[3]]; else { m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s); if (!m) return null; [mo, d, y] = [+m[1], +m[2], +m[3]]; if (mo > 12 && d <= 12) [mo, d] = [d, mo]; }
  const x = new Date(Date.UTC(y, mo - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? x : 'invalid';
}
const LIMITS: [RegExp, number, number, string][] = [[/^age(?:$|[_ ](?:years?|yrs?)$)/i, 0, 120, 'an age in years'], [/percent|pct|_perc$|%/i, 0, 100, 'a percentage'], [/^(?:prob(?:ability)?|p_?value|p_?val)$/i, 0, 1, 'a probability'], [/^(?:lat|latitude)$/i, -90, 90, 'a latitude'], [/^(?:lon|lng|longitude)$/i, -180, 180, 'a longitude'], [/^(?:bmi)$/i, 8, 120, 'a body mass index'], [/^(?:height|weight|income|population|count|duration|distance|price|gdp)(?:$|_)/i, 0, Infinity, 'a quantity that cannot be negative'], [/^(?:month)$/i, 1, 12, 'a month']];
const SENTINEL = [-9, -99, -999, -9999, 999, 9999, 99999];

export function auditTable(t: Table): DataAudit {
  const f: Finding[] = [], R = t.rows.length, loc = { file: t.name }, push = (title: string, severity: Finding['severity'], explanation: string, extra: Partial<Finding> = {}) => f.push(finding({ area: 'data', title, severity, explanation, status: 'review', location: loc, ...extra }));
  if (t.note) push('File structure needs a look', 'moderate', t.note);
  const nums: Record<string, Float64Array> = {};
  const columns = t.columns.map((name, j): ColumnInfo => {
    const vals: Cell[] = t.rows.map(r => r[j]), present = vals.filter(v => !isNa(v)), missing = R - present.length, c: ColumnInfo = { name, type: 'empty', n: present.length, missing, unique: 0, issues: [] }, L = { ...loc, section: name };
    if (missing) { const pc = 100 * missing / R; if (pc >= 5) push(`${name}: ${fmt(pc, 1)}% missing`, pc >= 20 ? 'major' : 'moderate', `${missing} of ${R} values are missing.`, { location: L, status: 'review', recalculated: `${missing} missing`, suggestion: 'Find out why values are missing before choosing complete cases or imputation.' }); }
    if (!present.length) { push(`${name}: column is empty`, 'minor', 'Every value is missing.', { location: L }); return c; }
    const strs = present.map(v => String(v).trim()), counts = new Map<string, number>(); for (const s of strs) counts.set(s, (counts.get(s) ?? 0) + 1); c.unique = counts.size;
    const ns = present.map(toNum), ok = ns.filter(x => !Number.isNaN(x)).length, share = ok / present.length;
    const sens = SENS.find(([, a, b]) => a.test(name) || (b && strs.slice(0, 200).filter(s => b.test(s)).length > Math.min(200, strs.length) * 0.5)); if (sens) { c.sensitive = sens[0]; push(`${name}: may hold personal information (${sens[0]})`, 'major', 'Values are hidden in this preview. Remove or code this column before sharing the file.', { location: L, suggestion: 'Drop the column, or replace it with a random code kept separately.', uncertainty: 'Based on the column name and the shape of the values.' }); }
    const dates = strs.slice(0, 500).filter(s => parseDate(s) !== null).length / Math.min(500, strs.length), bools = [...counts.keys()].every(s => /^(?:true|false|yes|no|y|n)$/i.test(s));
    const idName = /(?:^|_|\b)id$|^id(?:_|$)|identifier|^uuid$/i.test(name);
    if (dates > 0.8) { c.type = 'date'; const bad = strs.filter(s => parseDate(s) === 'invalid' || parseDate(s) === null).length; if (bad) push(`${name}: ${bad} invalid date${bad > 1 ? 's' : ''}`, 'major', 'These entries are not days that exist in the calendar, or are not dates.', { location: L, status: 'discrepancy' }); const fut = strs.filter(s => { const x = parseDate(s); return x instanceof Date && x.getTime() > Date.now() + 864e5; }).length; if (fut) push(`${name}: ${fut} date${fut > 1 ? 's' : ''} in the future`, 'moderate', 'Check whether these are planned dates or typing errors.', { location: L }); if (new Set(strs.slice(0, 5000).map(s => s.includes('/') ? '/' : '-')).size > 1) push(`${name}: mixed date formats`, 'moderate', 'Some dates use slashes and others use dashes. Day and month can be swapped silently.', { location: L }); }
    else if (share === 1 && !bools) c.type = idName && c.unique > 0.95 * present.length ? 'identifier' : 'number';
    else if (share >= 0.8 && !bools) { c.type = 'number'; const bad = [...new Set(strs.filter((_, i) => Number.isNaN(ns[i])))]; push(`${name}: text in a numeric column`, 'major', `${present.length - ok} value${present.length - ok > 1 ? 's are' : ' is'} not a number${c.sensitive ? '' : `, for example "${bad.slice(0, 3).join('", "')}"`}. They were left out of the summary, not changed.`, { location: L, suggestion: 'Decide whether each is a missing code, a unit or a typing error.' }); }
    else if (bools) c.type = 'boolean'; else if (idName && c.unique > 0.9 * present.length) c.type = 'identifier'; else c.type = c.unique <= Math.max(20, 0.05 * present.length) || c.unique <= 50 && c.unique < present.length * 0.5 ? 'category' : 'text';
    if (c.type === 'identifier') { const dup = present.length - c.unique; if (dup) push(`${name}: ${dup} repeated identifier${dup > 1 ? 's' : ''}`, 'major', 'An identifier appears more than once. That is expected in long or panel data, and an error in one-row-per-unit data.', { location: L }); }
    if (c.unique === 1 && R > 1) push(`${name}: same value in every row`, 'minor', 'A constant column carries no information for a model.', { location: L, status: 'review' });
    if (c.type === 'number') {
      const v = ns.filter(x => Number.isFinite(x)), s = [...v].sort((a, b) => a - b), m = mean(v), sd = Math.sqrt(variance(v)); Object.assign(c, { mean: m, sd, min: s[0], q1: quantile(s, .25), median: quantile(s, .5), q3: quantile(s, .75), max: s[s.length - 1] });
      c.skew = sd > 0 ? mean(v.map(x => ((x - m) / sd) ** 3)) : 0; const iqr = c.q3! - c.q1!; c.outliers = iqr > 0 ? v.filter(x => x < c.q1! - 3 * iqr || x > c.q3! + 3 * iqr).length : 0;
      const lo = s[0], hi = s[s.length - 1], k = hi > lo ? Math.min(24, Math.max(6, Math.ceil(Math.log2(v.length) + 1))) : 1, w = (hi - lo) / k || 1, h = Array(k).fill(0); for (const x of v) h[Math.min(k - 1, Math.floor((x - lo) / w))]++; c.hist = { lo, width: w, counts: h };
      const lim = LIMITS.find(([re]) => re.test(name)); if (lim) { const bad = v.filter(x => x < lim[1] || x > lim[2]).length; if (bad) push(`${name}: ${bad} impossible value${bad > 1 ? 's' : ''}`, 'major', `The name suggests ${lim[3]}, but ${bad === 1 ? 'one value lies' : `${bad} values lie`} outside ${lim[1]} to ${lim[2] === Infinity ? 'any positive number' : lim[2]}.`, { location: L, status: 'potential', range: `${lim[1]} to ${lim[2]}`, recalculated: `observed ${fmt(lo)} to ${fmt(hi)}`, suggestion: 'Check the codebook. It may be a missing code or a different unit.' }); }
      const sen = SENTINEL.filter(x => v.includes(x) && (x < c.q1! - 1.5 * iqr || x > c.q3! + 1.5 * iqr)); if (sen.length) push(`${name}: possible missing-value code (${sen.join(', ')})`, 'major', 'These numbers are often used to mark missing values. If so, they distort the mean.', { location: L, status: 'potential', suggestion: 'Check the codebook and recode them as missing.' });
      if (c.outliers) push(`${name}: ${c.outliers} extreme value${c.outliers > 1 ? 's' : ''}`, 'minor', 'More than 3 interquartile ranges from the middle half of the data. Extreme values can be real, so none were removed.', { location: L, formula: 'below Q1 − 3·IQR or above Q3 + 3·IQR' });
      if (Math.abs(c.skew) > 2 && v.length > 30) push(`${name}: strongly skewed`, 'info', `Skewness is ${fmt(c.skew, 2)}. The mean may be a poor summary.`, { location: L, status: 'review', suggestion: 'Report the median, or consider a transformation and say so.' });
      const arr = new Float64Array(R); vals.forEach((x, i) => { arr[i] = isNa(x) ? NaN : toNum(x); }); nums[name] = arr;
    } else if (c.type !== 'date' && c.type !== 'identifier') {
      c.top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8);
      const g = new Map<string, Set<string>>(); for (const k of counts.keys()) { const x = k.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); (g.get(x) ?? g.set(x, new Set()).get(x)!).add(k); } const mix = [...g.values()].filter(s => s.size > 1);
      const raw = new Set(present.map(String)); if (raw.size > counts.size) push(`${name}: spaces around some values`, 'minor', 'Leading or trailing spaces make equal categories look different to software.', { location: L, status: 'potential' });
      if (mix.length && c.type !== 'text' && !c.sensitive) push(`${name}: same category spelled differently`, 'moderate', mix.slice(0, 3).map(s => [...s].map(x => `"${x}"`).join(' and ')).join('; ') + '.', { location: L, status: 'potential', suggestion: 'Choose one spelling and record the change.' });
      const units = strs.filter(s => /^[-+]?\d+(?:\.\d+)?\s?(?:kg|lbs?|cm|mm|m|km|mi|in|ft|°?[CF]|%|mg|g|ml|l|usd|\$)$/i.test(s)); if (units.length > strs.length * 0.5) { const u = new Set(units.map(s => s.replace(/^[-+\d.\s]+/, '').toLowerCase())); push(`${name}: numbers stored with units`, u.size > 1 ? 'major' : 'moderate', u.size > 1 ? `The column mixes units: ${[...u].join(', ')}.` : `Values carry the unit "${[...u][0]}", so software reads them as text.`, { location: L, suggestion: 'Move the unit into the column name.' }); }
    }
    return c;
  });
  const key = new Map<string, number[]>(); t.rows.forEach((r, i) => { const k = JSON.stringify(r.map(v => isNa(v) ? null : String(v).trim())); const a = key.get(k); if (a) a.push(i + 2); else key.set(k, [i + 2]); });
  const groups = [...key.values()].filter(a => a.length > 1), extra = groups.reduce((s, a) => s + a.length - 1, 0);
  if (extra) push(`${extra} duplicated row${extra > 1 ? 's' : ''}`, 'major', `${groups.length} record${groups.length > 1 ? 's appear' : ' appears'} more than once with identical values in every column, for example file rows ${groups[0].slice(0, 4).join(' and ')}.`, { status: 'review', recalculated: `${R} rows, ${R - extra} distinct`, suggestion: 'Find out whether these are repeated entries or real repeats. Nothing was removed.' });
  const cn = columns.filter(c => c.type === 'number' && !c.sensitive && c.unique > 1).slice(0, 30).map(c => c.name), rr = cn.map(() => cn.map((): number | null => null));
  for (let i = 0; i < cn.length; i++) { rr[i][i] = 1; for (let j = 0; j < i; j++) { const x: number[] = [], y: number[] = [], a = nums[cn[i]], b = nums[cn[j]]; for (let k = 0; k < R; k++) if (!Number.isNaN(a[k]) && !Number.isNaN(b[k])) { x.push(a[k]); y.push(b[k]); } const v = x.length > 2 ? pearson(x, y) : NaN; rr[i][j] = rr[j][i] = Number.isNaN(v) ? null : v; if (Math.abs(v) > 0.95 && x.length > 9) push(`${cn[j]} and ${cn[i]} carry almost the same information`, 'moderate', `Their correlation is ${fmt(v, 3)}. Using both as predictors makes their coefficients unstable.`, { recalculated: `r = ${fmt(v, 4)}`, status: 'review', suggestion: 'Keep one, or combine them.' }); } }
  const B = Math.min(60, Math.max(1, R)), miss = t.columns.map((_, j) => { const a = Array(B).fill(0), z = Array(B).fill(0); t.rows.forEach((r, i) => { const b = Math.min(B - 1, Math.floor(i * B / R)); z[b]++; if (isNa(r[j])) a[b]++; }); return a.map((x, i) => z[i] ? x / z[i] : 0); });
  if (!R) push('The table has no rows', 'major', 'Only a header was found.', { status: 'insufficient' });
  return { name: t.name, rows: R, cols: t.columns.length, columns, duplicates: { extra, groups: groups.length, example: groups[0] ?? [] }, missingCells: columns.reduce((s, c) => s + c.missing, 0), missMatrix: miss, corr: { names: cn, r: rr }, findings: f };
}
/** Explicit, logged changes. The original table is never modified. */
export type Step = { op: 'drop-duplicates' } | { op: 'trim'; column: string } | { op: 'recode-missing'; column: string; value: string } | { op: 'drop-column'; column: string } | { op: 'lowercase'; column: string };
export function applySteps(t: Table, steps: Step[]): { table: Table; log: string[] } {
  let columns = [...t.columns], rows = t.rows.map(r => [...r]); const log: string[] = [];
  for (const s of steps) {
    if (s.op === 'drop-duplicates') { const seen = new Set<string>(), before = rows.length; rows = rows.filter(r => { const k = JSON.stringify(r.map(v => isNa(v) ? null : String(v).trim())); if (seen.has(k)) return false; seen.add(k); return true; }); log.push(`Kept the first copy of each identical row: ${before} rows became ${rows.length}.`); continue; }
    const j = columns.indexOf(s.column); if (j < 0) { log.push(`Skipped: column ${s.column} does not exist.`); continue; }
    if (s.op === 'drop-column') { columns = columns.filter((_, i) => i !== j); rows = rows.map(r => r.filter((_, i) => i !== j)); log.push(`Removed column ${s.column}.`); continue; }
    let c = 0; for (const r of rows) { const v = r[j]; let x: Cell = v; if (s.op === 'trim' && typeof v === 'string') x = v.trim(); if (s.op === 'lowercase' && typeof v === 'string') x = v.trim().toLowerCase(); if (s.op === 'recode-missing' && v !== null && String(v).trim() === s.value) x = null; if (x !== v) { r[j] = x; c++; } }
    log.push(s.op === 'trim' ? `Removed outer spaces in ${s.column}: ${c} cells changed.` : s.op === 'lowercase' ? `Changed ${s.column} to lower case: ${c} cells changed.` : `Set "${(s as { value: string }).value}" to missing in ${s.column}: ${c} cells changed.`);
  }
  return { table: { name: t.name, columns, rows }, log };
}
