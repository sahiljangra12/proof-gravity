import { checkTest } from './stats.ts';
import type { Modifier, TestKind } from './stats.ts';
import { finding } from './types.ts';
import type { Finding, Location } from './types.ts';

/** Reads tables of test results: tab-separated (pasted, Word, HTML, PDF), Markdown pipes and LaTeX rows.
 *  A statistic, its degrees of freedom and a P-value are linked only when they stand in one row under headings that name them. */
export interface TableCoverage { name: string; rows: number; checked: number; notChecked: number; reasons: string[]; location: Location }
export interface TableResult { findings: Finding[]; coverage: TableCoverage[]; tests: { kind: TestKind; text: string; start: number; end: number }[]; claimed: [number, number][] }
interface Row { cells: string[]; start: number; end: number }
interface Block { rows: Row[]; before: string; after: string; start: number; end: number }

const dash = /[\u2212\u2013\u2012\u2010\u2011]/g;
const tidy = (s: string) => s.replace(/\\(?:textbf|textit|emph|text|mathrm|mathit|mathbf|textrm|bm)\{([^{}]*)\}/g, '$1').replace(/\\multi(?:column|row)\{[^{}]*\}\{[^{}]*\}\{([^{}]*)\}/g, '$1').replace(/\\chi/g, 'χ').replace(/\\%/g, '%').replace(/\\(?:toprule|midrule|bottomrule|hline|centering|small|footnotesize)|\\cmidrule(?:\([^)]*\))?\{[^}]*\}|\\cline\{[^}]*\}/g, '').replace(/\\[,;:! ]/g, '').replace(/[${}]/g, '').replace(/\*\*|__/g, '').replace(/[\u00a0\u2009\u202f\u2007]/g, ' ').replace(dash, '-').trim();

/** Consecutive table rows with their positions in the text. */
export function findBlocks(t: string): Block[] {
  const lines: { s: string; at: number }[] = []; let at = 0; for (const s of t.split('\n')) { lines.push({ s, at }); at += s.length + 1; }
  type K = 'tab' | 'pipe' | 'amp' | ''; const amp = (s: string) => /(^|[^\\])&/.test(s) && /\\\\/.test(s);
  const kind = (s: string): K => /\t/.test(s) && s.trim() ? 'tab' : (s.match(/\|/g) ?? []).length >= 2 ? 'pipe' : amp(s) ? 'amp' : '';
  const rule = (s: string) => /^\s*(?:\\(?:toprule|midrule|bottomrule|hline|cmidrule.*|cline.*)\s*)+$/.test(s) || !s.trim();
  const out: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const k = kind(lines[i].s); if (!k) continue; const rows: Row[] = []; let j = i;
    for (; j < lines.length; j++) { const { s, at } = lines[j];
      if (kind(s) !== k) { // a panel title, or the rules and blank lines of a LaTeX table, may stand between two rows
        const next = lines[j + 1] && kind(lines[j + 1].s) === k; if (k === 'amp' && rule(s) && j + 1 < lines.length && lines.slice(j + 1, j + 4).some(l => kind(l.s) === k)) continue;
        if (next && k !== 'pipe' && s.trim() && s.length < 100) { rows.push({ cells: [tidy(s.replace(/\\\\.*$/, ''))], start: at, end: at + s.length }); continue; } break; }
      if (k === 'pipe') { if (/^[\s|:+-]+$/.test(s)) continue; rows.push({ cells: s.trim().replace(/^\||\|$/g, '').split('|').map(tidy), start: at, end: at + s.length }); }
      else if (k === 'tab') rows.push({ cells: s.replace(/\r$/, '').split('\t').map(tidy), start: at, end: at + s.length });
      else { let o = 0; for (const part of s.split(/\\\\(?:\[[^\]]*\])?/)) { const a = s.indexOf(part, o); o = a + part.length; if (/(^|[^\\])&/.test(part)) rows.push({ cells: part.split(/(?<!\\)&/).map(tidy), start: at + a, end: at + a + part.length }); } }
    }
    const start = lines[i].at, end = rows.at(-1)!.end, near = (from: number, step: number, max: number, ok: (s: string) => boolean) => { const g: string[] = []; for (let q = from, blank = 0; lines[q] && g.length < max && blank < 2; q += step) { const s = lines[q].s; if (!s.trim()) { blank++; continue; } if (kind(s) || !ok(s)) break; g.push(s); } return g; };
    const cap = (s: string) => /^\s*(?:table|tab\.|panel)\b|\\caption|\\begin|\\centering|\\label/i.test(s), before = near(i - 1, -1, 6, cap).reverse().join(' '), after = near(j, 1, 4, s => cap(s) || /^\s*(?:notes?\b|\*|†|‡|[a-c]\s|\\end|p[- ]?values?|adjust|all (?:tests|p))/i.test(s) || rule(s)).join(' ');
    if (rows.length >= 2) out.push({ rows, before, after, start, end }); i = j - 1;
  }
  return out;
}

type Role = TestKind | 'df' | 'df1' | 'df2' | 'p' | 'padj' | 'test' | '';
interface Head { role: Role; label: string; df?: string; mods: Modifier[] }
const ADJ = /adj|corrected|bonf|holm|hochberg|fdr|tukey|sidak|šidák|\bq\b/i;
export function headOf(raw: string): Head {
  const label = raw.trim(), s = label.replace(/[\s*_]+/g, ' ').replace(/[.:]$/, '').trim(), l = s.toLowerCase(), mods: Modifier[] = /one[- ]?(?:sided|tailed)|1[- ]?(?:sided|tailed)/i.test(s) ? ['one-sided'] : [], base = l.replace(/\s*\((?:[^)]*(?:sided|tailed)[^)]*)\)|,?\s*(?:one|two|1|2)[- ]?(?:sided|tailed)/g, '').replace(/[.:]$/, '').trim();
  const at = /^(t|F|r|χ\s?2|χ²)\s*\(\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d+(?:\.\d+)?))?\s*\)$/.exec(s); if (at) return { role: at[1] === 't' ? 't' : at[1] === 'F' ? 'F' : at[1] === 'r' ? 'r' : 'chi2', label, df: at[3] ? `${at[2]},${at[3]}` : at[2], mods };
  const p = /^(?:p|p[- ]?val(?:ue)?s?|sig|signif(?:icance)?|prob)$/.test(base.replace(/\s*\(?(?:unadjusted|raw|uncorrected|nominal)\)?\s*/, '').trim());
  if (p) return { role: 'p', label, mods };
  if (/^q(?:[- ]?val(?:ue)?s?)?$/.test(base) || /(?:^|[^a-z])p(?:[^a-z]|$)|p[- ]?val/.test(base) && ADJ.test(base)) return { role: 'padj', label, mods };
  if (/^(?:d\.?\s?f|degrees of freedom|ν)$/.test(l)) return { role: 'df', label, mods };
  if (/^(?:d\.?f\.?\s?1|num(?:erator|\.)?\s?d\.?f|d\.?f\s?\(?(?:num|between|model)\w*\)?)$/.test(l)) return { role: 'df1', label, mods }; if (/^(?:d\.?f\.?\s?2|den(?:om(?:inator)?|\.)?\s?d\.?f|d\.?f\s?\(?(?:den|error|residual|within)\w*\)?)$/.test(l)) return { role: 'df2', label, mods };
  const tail = /[- ]?(?:val(?:ue)?s?|stat(?:istic)?s?|ratio|score)?$/.source;
  if (/^t$/.test(s) || new RegExp('^t' + tail.replace('?$', '$')).test(l) && l !== 't') return { role: 't', label, mods };
  if (/^F$/.test(s) || new RegExp('^f' + tail.replace('?$', '$')).test(l) && l !== 'f') return { role: 'F', label, mods };
  if (/^[zZ]$/.test(s) || new RegExp('^z' + tail.replace('?$', '$')).test(l) && l !== 'z') return { role: 'z', label, mods };
  if (/^r$/.test(s) || /^pearson(?:'s)? r$/.test(l)) return { role: 'r', label, mods };
  if (/^(?:χ|x|chi[- ]?)\s?\^?(?:2|²|squared?)(?:[- ]?(?:val(?:ue)?|stat(?:istic)?))?$/.test(l)) return { role: 'chi2', label, mods };
  if (/^(?:test(?: statistic)?|statistic|test result|result)$/.test(l)) return { role: 'test', label, mods };
  return { role: '', label, mods };
}
const STAT: Role[] = ['t', 'z', 'F', 'chi2', 'r'];
const isHeader = (h: Head[]) => h.some(x => x.role === 'p' || x.role === 'padj') && h.some(x => STAT.includes(x.role) || x.role === 'test');
const EMPTY = /^(?:|-+|—|n\/?a|nr|\.{1,3}|…|not reported)$/i, NUM = /^[-+]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?$/i;
const bare = (s: string, comma: boolean) => { let x = s.replace(/\s*(?:\*+|[†‡§¶]+|\^[a-z]|[ᵃᵇᶜ])+$/u, '').replace(/^\((.*)\)$/, '$1').replace(/\s+/g, ''); if (comma) x = x.replace(',', '.'); return x; };
const readP = (s: string, comma: boolean): { op: '=' | '<' | '>'; p: string } | null => { const x = bare(s, comma).replace(/^p/i, '').replace(/≤/, '<').replace(/≥/, '>').replace(/^([<>])=/, '$1'), m = /^([<>=])?(.+)$/.exec(x); return m && NUM.test(m[2]) ? { op: (m[1] as '<') ?? '=', p: m[2] } : null; };
const EXPR = /^(t|F|r|z|χ\s?(?:2|²))\s*(?:\(\s*(\d+(?:\.\d+)?)\s*(?:,\s*(?:N\s*=\s*)?(\d+(?:\.\d+)?)\s*)?\))?\s*=\s*([-+]?\d*\.?\d+)$/;

export function checkTables(text: string, loc: (a: number, b: number) => Location, modifiersIn: (s: string) => Modifier[], clean = true): TableResult {
  const R: TableResult = { findings: [], coverage: [], tests: [], claimed: [] }; let nth = 0;
  for (const b of findBlocks(text)) {
    let head: Head[] | null = null, groups: number[][] = [], panel = '', shift = 0, comma = false, rowNo = 0, cov: TableCoverage | null = null; const context = [b.before, b.after].map(tidy).join(' '), blockMods = modifiersIn(context), noDf: Row[] = [];
    const name = () => { const m = /\b(?:Table|Tab\.)\s*([A-Z]?\d+[A-Za-z]?)/i.exec(b.before); return m ? `Table ${m[1]}` : `Table ${nth} in the text`; };
    const miss = (why: string) => { cov!.notChecked++; if (!cov!.reasons.includes(why)) cov!.reasons.push(why); };
    for (let i = 0; i < b.rows.length; i++) { const r = b.rows[i], h = r.cells.map(headOf);
      if (isHeader(h)) { head = h; rowNo = 0; const later = b.rows.slice(i + 1), body = later.slice(0, Math.max(0, later.findIndex(q => isHeader(q.cells.map(headOf)))) || undefined).filter(q => q.cells.length > 1);
        // a missing heading over the row names is common; accept it only when every row agrees
        shift = body.length && body.every(q => q.cells.length === r.cells.length + 1 && !NUM.test(q.cells[0]) && q.cells[0]) ? 1 : 0;
        const pc = head.flatMap((x, c) => x.role === 'p' || x.role === 'padj' ? [c] : []); if (body.length && pc.every(c => { const v = body.map(q => readP(q.cells[c + shift] ?? '', false)).filter(x => x !== null); return v.length > 0 && v.every(x => Number(x!.p) > 1); })) { head = null; continue; } // a column of numbers above 1 is not a column of probabilities
        comma = body.some(q => pc.some(c => /^[<>=]?\s*0?,\d+/.test(q.cells[c + shift] ?? '')));
        // several sets of columns side by side: each must hold exactly one statistic and one P-value, in the same order
        const used = head.map((x, c) => [x.role, c] as const).filter(([x]) => x), stats = used.filter(([x]) => STAT.includes(x) || x === 'test').length; groups = [];
        if (stats === 1) groups = [used.map(([, c]) => c)]; else if (used.length % stats === 0) { const w = used.length / stats, sig = (g: number) => used.slice(g * w, g * w + w).map(([x]) => x).join(); if (Array.from({ length: stats }, (_, g) => sig(g)).every(s => s === sig(0) && /\bp(?:adj)?\b/.test(s))) groups = Array.from({ length: stats }, (_, g) => used.slice(g * w, g * w + w).map(([, c]) => c)); }
        if (!cov) { nth++; cov = { name: name(), rows: 0, checked: 0, notChecked: 0, reasons: [], location: loc(b.start, b.rows[i].end) }; R.coverage.push(cov); } continue; }
      if (!head || !cov) continue; const full = r.cells.filter(Boolean);
      if (full.length <= 1 || !r.cells.slice(1).some(c => /\d/.test(c))) { if (full.length === 1) panel = full[0]; continue; }
      rowNo++; cov.rows++; const label = r.cells[0] && !NUM.test(bare(r.cells[0], comma)) ? r.cells[0] : '';
      if (!groups.length) { miss('It is not clear which P-value belongs to which statistic.'); continue; }
      const width = head.length + shift; if (r.cells.length !== width && !(r.cells.length > width && r.cells.slice(width).every(c => !c))) { miss('Some rows have a different number of cells than the heading, so the columns cannot be matched.'); continue; }
      for (const g of groups) { const col = (x: Role) => { const c = g.find(c => head![c].role === x); return c === undefined ? undefined : c + shift; }, val = (x: Role) => { const c = col(x); return c === undefined ? undefined : r.cells[c]; };
        const kc = g.find(c => STAT.includes(head![c].role) || head![c].role === 'test')!, H = head[kc]; let kind = H.role as TestKind, stat = r.cells[kc + shift], df1: string | undefined, df2: string | undefined;
        if (EMPTY.test(stat)) { miss('Some rows have no test statistic.'); continue; }
        if (H.role === 'test') { const m = EXPR.exec(bare(stat, comma).replace(/([(,=])/g, '$1')); if (!m) { miss('A test column holds text that could not be read as a statistic.'); continue; } kind = ({ t: 't', F: 'F', r: 'r', z: 'z' } as Record<string, TestKind>)[m[1]] ?? 'chi2'; df1 = m[2]; df2 = kind === 'F' ? m[3] : undefined; stat = m[4]; }
        else { stat = bare(stat, comma).replace(/(\d),(?=\d{3}\b)/g, '$1'); if (!NUM.test(stat)) { miss('Some statistics could not be read as numbers.'); continue; }
          const d = val('df') ?? H.df; const pair = d ? /^\(?\s*(\d+(?:\.\d+)?)\s*[,;/]\s*(\d+(?:\.\d+)?)\s*\)?$/.exec(d) : null; if (pair && kind === 'F') { df1 = pair[1]; df2 = pair[2]; } else if (kind === 'F') { df1 = val('df1'); df2 = val('df2'); } else df1 = d !== undefined && !EMPTY.test(d) ? bare(d, comma) : undefined; }
        const pc = col('p') ?? col('padj'), adjustedOnly = col('p') === undefined, pr = pc === undefined ? null : readP(r.cells[pc], comma);
        if (!pr) { miss(pc !== undefined && EMPTY.test(r.cells[pc]) ? 'Some rows have no P-value.' : 'Some P-values could not be read as numbers.'); continue; }
        if (kind !== 'z' && (!df1 || !NUM.test(df1)) || kind === 'F' && (!df2 || !NUM.test(df2))) { noDf.push(r); miss('Some rows have no degrees of freedom.'); continue; }
        let mods = [...new Set([...blockMods, ...modifiersIn(`${panel} ${label} ${r.cells[pc!]}`), ...H.mods, ...head[pc! - shift].mods, ...(adjustedOnly ? ['adjusted' as Modifier] : [])])]; if (!adjustedOnly) mods = mods.filter(m => m !== 'adjusted' || !g.some(c => head![c].role === 'padj'));
        const where = `${cov.name}, ${panel ? `${panel.slice(0, 60)}, ` : ''}row ${rowNo}${label ? ` (${label.slice(0, 60)})` : ''}, columns ${g.map(c => head![c].label).join(', ')}`, l: Location = { ...loc(r.start, r.end), quote: r.cells.join(' | '), cell: where };
        const f = checkTest({ kind, stat, df1, df2, ...pr, modifiers: mods, clean, location: l }); f.uncertainty = [f.uncertainty, 'The numbers were linked because they stand in one row under these headings.'].filter(Boolean).join(' ');
        R.findings.push(f); R.tests.push({ kind, text: r.cells.join(' | '), start: r.start, end: r.end }); R.claimed.push([r.start, r.end]); cov.checked++; }
    }
    if (cov?.notChecked) R.findings.push(finding({ area: 'statistics', title: cov.checked ? `${cov.name}: some rows were not checked` : `${cov.name} could not be checked`, status: noDf.length === cov.notChecked ? 'insufficient' : 'extraction', severity: noDf.length === cov.notChecked ? 'insufficient' : 'unresolved', reported: `${cov.checked} of ${cov.checked + cov.notChecked} test${cov.checked + cov.notChecked > 1 ? 's' : ''} checked`, explanation: `${cov.reasons.join(' ')} Nothing was guessed.`, suggestion: 'Compare these rows with the document, or type them into the statistics lab.', location: { ...cov.location, cell: cov.name } }));
  }
  return R;
}

export type Coverage = 'none' | 'failed' | 'partial' | 'consistent' | 'review';
export const COVERAGE: Record<Coverage, string> = { none: 'No eligible tests', failed: 'Tests found, but none could be read', partial: 'Partly checked', consistent: 'Checked, no inconsistency found', review: 'Review needed' };
