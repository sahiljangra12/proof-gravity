import { checkCi, checkCoef, checkPercent, checkTest } from './stats.ts';
import type { Modifier, TestKind } from './stats.ts';
import { checkTables } from './papertable.ts';
import type { Coverage, TableCoverage } from './papertable.ts';
import { finding } from './types.ts';
import type { Finding, Location } from './types.ts';

export interface Doc { name: string; pages: string[]; method: string; reliability: string }
/** Offsets refer to the joined text; pages are separated by one line break. */
export const joinPages = (d: Doc): string => d.pages.join('\n');
export function locate(d: Doc, start: number, end: number): Location {
  let p = 0, off = 0; while (p < d.pages.length - 1 && start >= off + d.pages[p].length + 1) { off += d.pages[p].length + 1; p++; }
  const text = joinPages(d), a = Math.max(0, start - 60), b = Math.min(text.length, end + 40);
  return { file: d.name, page: p + 1, start: start - off, end: end - off, quote: (a > 0 ? '…' : '') + text.slice(a, b).replace(/\s+/g, ' ').trim() + (b < text.length ? '…' : ''), line: d.pages.length === 1 ? text.slice(0, start).split('\n').length : undefined };
}

/** Same-length normalisation, so offsets stay valid. */
export const normalise = (s: string): string => s.replace(/[\u2212\u2013\u2012\u2010\u2011]/g, '-').replace(/[\u00a0\u2009\u202f\u2007\u2002\u2003\r\t]/g, ' ').replace(/[\u03c7\ud835\udf12]/g, 'χ').replace(/[\u2264]/g, '<').replace(/[\u2265]/g, '>').replace(/\uff1d/g, '=');
const N1 = String.raw`[-+]?\s?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?`;
const P = String.raw`[pP](?:[- ]?values?)?\s*(?:(=|<|>)=?\s*(${N1})|(?:was|of)\s+(${N1}))`;
const MODS: [RegExp, Modifier][] = [
  [/one[- ]?(?:sided|tailed)/i, 'one-sided'], [/bonferroni|holm\b|hochberg|\bFDR\b|false discovery|adjusted p|p[- ]?adj|tukey|sidak|šidák|q[- ]value|corrected for multiple/i, 'adjusted'],
  [/robust standard|robust SE|cluster(?:ed|-robust)|heteroske|newey|sandwich/i, 'robust'], [/bayes|credible|posterior|\bHDI\b/i, 'bayesian'], [/bootstrap|permutation|randomi[sz]ation test/i, 'bootstrap'],
  [/mann[- ]whitney|wilcoxon|kruskal|fisher'?s exact|spearman|kendall|friedman|exact test|signed[- ]rank/i, 'nonparametric'], [/greenhouse|huynh|sphericity/i, 'sphericity'], [/survey[- ]weight|complex sampl|design[- ]based|sampling weights/i, 'survey'],
];
export const modifiersIn = (s: string): Modifier[] => MODS.filter(([r]) => r.test(s)).map(([, m]) => m);
/** The sentence around a match. Full stops inside numbers and common abbreviations do not end a sentence. */
export function sentenceAt(t: string, start: number, end: number): string {
  const stop = /[.!?](?=\s+[A-Z(])|\n\s*\n/g; let a = 0, b = t.length, m: RegExpExecArray | null; const from = Math.max(0, start - 700); stop.lastIndex = from; a = from;
  while ((m = stop.exec(t))) { if (m.index < start) { if (!/\b(?:vs|al|Fig|Tab|Eq|e\.g|i\.e|cf|approx|no|St|Dr)$/i.test(t.slice(Math.max(0, m.index - 6), m.index))) a = m.index + 1; } else if (m.index >= end - 1) { b = m.index + 1; break; } }
  return t.slice(a, Math.min(b, end + 500));
}

const n = (s: string | undefined) => (s ?? '').replace(/\s+/g, '').replace(/^\+/, '').replace(/(\d),(?=\d{3})/g, '$1');
export interface Extracted { kind: string; text: string; start: number; end: number }

/** Finds reported statistics in running text and checks each one. */
export interface Summary { status: Coverage; prose: number; inTables: number; tables: TableCoverage[]; notChecked: number }
export function checkDocument(d: Doc): { findings: Finding[]; extracted: Extracted[]; coverage: Summary } {
  const t = normalise(joinPages(d)), out: Finding[] = [], ex: Extracted[] = [], used: Record<string, [number, number][]> = {};
  const clean = !/OCR/i.test(d.method), free = (g: string, a: number, b: number) => !(used[g] ??= []).some(([x, y]) => a < y && b > x);
  const add = (kind: string, m: RegExpExecArray, f: (loc: Location, mods: Modifier[]) => Finding | Finding[]) => {
    const a = m.index, b = a + m[0].length, g = kind === 'interval' ? 'interval' : kind === 'coefficient' ? 'coef' : 'test'; if (!free(g, a, b)) return; used[g].push([a, b]); ex.push({ kind, text: m[0].replace(/\s+/g, ' '), start: a, end: b });
    out.push(...[f(locate(d, a, b), modifiersIn(sentenceAt(t, a, b)))].flat());
  };
  // Tables first, so a row that was read as a whole is not read again as running text.
  const tab = checkTables(joinPages(d), (a, b) => locate(d, a, b), modifiersIn, clean); out.push(...tab.findings); for (const x of tab.tests) ex.push({ ...x, text: x.text.replace(/\s+/g, ' ') }); for (const s of tab.claimed) for (const g of ['test', 'coef']) (used[g] ??= []).push(s);
  const each = (re: RegExp, f: (m: RegExpExecArray) => void) => { let m; re.lastIndex = 0; while ((m = re.exec(t))) { f(m); if (!m[0]) re.lastIndex++; } };
  const mid = String.raw`(?:\s*[,;]\s*(?![pP]\b)[^;,.()]{0,45}(?:\.\d+)?[^;,.()]{0,12}){0,3}?\s*[,;(]?\s*`;
  const pv = (m: RegExpExecArray, k: number) => ({ op: (m[k] || '=') as '=' | '<' | '>', p: n(m[k + 1] ?? m[k + 2]) || undefined });

  // t(28) = 2.10, p = .04 · F(2, 57) = 4.5, p < .05 · χ²(1, N = 90) = 4.0, p = .046 · r(38) = .40, p = .01 · z = 2.1, p = .036
  each(new RegExp(String.raw`(?<![A-Za-z])t\s*[\[(]\s*(?:df\s*=\s*)?(${N1})\s*[\])]\s*=\s*(${N1})(?:${mid}${P})?`, 'g'), m => add('t', m, (location, modifiers) => checkTest({ kind: 't', df1: n(m[1]), stat: n(m[2]), ...pv(m, 3), modifiers, clean, location })));
  each(new RegExp(String.raw`(?<![A-Za-z])F\s*[\[(]\s*(${N1})\s*[,;]\s*(${N1})\s*[\])]\s*=\s*(${N1})(?:${mid}${P})?`, 'g'), m => add('F', m, (location, modifiers) => checkTest({ kind: 'F', df1: n(m[1]), df2: n(m[2]), stat: n(m[3]), ...pv(m, 4), modifiers, clean, location })));
  each(new RegExp(String.raw`(?:χ|(?<![A-Za-z])[Xx](?=\s*(?:2|²|\^))|[Cc]hi[- ]?squared?)\s*(?:\^?2|²)?\s*[\[(]\s*(?:df\s*=\s*)?(${N1})\s*(?:[,;]\s*[Nn]\s*=\s*(${N1})\s*)?[\])]\s*=\s*(${N1})(?:${mid}${P})?`, 'g'), m => add('chi2', m, (location, modifiers) => checkTest({ kind: 'chi2', df1: n(m[1]), stat: n(m[3]), ...pv(m, 4), modifiers, clean, location })));
  each(new RegExp(String.raw`(?<![A-Za-z])r\s*[\[(]\s*(?:df\s*=\s*)?(${N1})\s*[\])]\s*=\s*(${N1})(?:${mid}${P})?`, 'g'), m => add('r', m, (location, modifiers) => checkTest({ kind: 'r', df1: n(m[1]), stat: n(m[2]), ...pv(m, 3), modifiers, clean, location })));
  each(new RegExp(String.raw`(?<![A-Za-z])[zZ]\s*=\s*(${N1})${mid}${P}`, 'g'), m => add('z', m, (location, modifiers) => checkTest({ kind: 'z', stat: n(m[1]), ...pv(m, 2), modifiers, clean, location })));

  // b = 0.52, SE = 0.21, t = 2.48, p = .014
  each(new RegExp(String.raw`(?<![A-Za-z])(?:[bB]|β|[Bb]eta|coef(?:ficient)?\.?)\s*=\s*(${N1})\s*[,;(]\s*\(?\s*(?:SE|S\.E\.|s\.e\.|se|standard error)\s*=\s*(${N1})\s*\)?(?:\s*[,;]\s*(t|z)\s*(?:[\[(]\s*(${N1})\s*[\])])?\s*=\s*(${N1}))?(?:\s*[,;]\s*${P})?`, 'g'), m => add('coefficient', m, (location, modifiers) => { const tested = !free('test', m.index, m.index + m[0].length); return m[5] || m[7] || m[8] ? checkCoef({ b: n(m[1]), se: n(m[2]), stat: n(m[5]) || undefined, statKind: m[3] as 't' | 'z' | undefined, df: n(m[4]) || undefined, ...(tested ? {} : pv(m, 6)), modifiers, clean, location }) : []; }));

  // OR = 1.80, 95% CI [1.10, 2.95], p = .02 · mean difference = 2.5 (95% CI 1.1 to 3.9)
  const measure = String.raw`((?:adjusted |crude |unadjusted )?(?:odds ratio|risk ratio|relative risk|hazard ratio|rate ratio)|(?<![A-Za-z])a?(?:OR|RR|HR|IRR)(?![A-Za-z])|(?:mean |risk )?difference|(?<![A-Za-z])(?:MD|SMD|RD|ATE|M|[bBdg]|β)(?![A-Za-z])|coefficient|estimate|effect)`;
  each(new RegExp(String.raw`${measure}\s*(?:\((?:a?OR|RR|HR|IRR|MD|SMD|RD)\)\s*)?(?:=|:|of|was)\s*(${N1})\s*%?\s*[,;(\[]*\s*(?:with\s+(?:a\s+)?)?(9\d(?:\.\d)?|80|50)\s*%\s*(?:CI|confidence interval|C\.I\.|credible interval|CrI)\s*(?:\(CI\))?\s*[:=,]?\s*[\[(]?\s*(${N1})\s*%?\s*(?:,|;|to|-(?=\s*\d|\s*\.))\s*(${N1})\s*%?\s*[\])]?\)?(?:\s*[,;]\s*${P})?`, 'gi'), m => add('interval', m, (location, modifiers) => checkCi({ label: m[1].trim(), est: n(m[2]), level: Number(m[3]), lo: n(m[4]), hi: n(m[5]), ratio: /ratio|relative|OR$|RR$|HR$/i.test(m[1].trim()) && !/^(?:M|b|d)$/i.test(m[1].trim()), ...pv(m, 6), modifiers, clean, location })));

  // 45 of 120 (37.5%) · 45/120 (37.5%)
  each(new RegExp(String.raw`(?<![\d.,/])(\d[\d,]*)\s*(?:/|(?:out\s+)?of(?:\s+the)?)\s*(\d[\d,]*)\s*(?:[a-z][a-z-]*\s+){0,3}[(\[]\s*(\d+(?:\.\d+)?)\s*%\s*[)\]]`, 'g'), m => add('percentage', m, location => checkPercent(n(m[1]).replace(/,/g, ''), n(m[2]).replace(/,/g, ''), m[3], location, clean)));

  each(/(?<![A-Za-z])[pP]\s*(?:=|<|>)\s*(-\s?\d+(?:\.\d+)?|[1-9]\d*(?:\.\d+)?)/g, m => { const v = Number(n(m[1])); if (v > 1 || v < 0) add('p', m, location => finding({ area: 'statistics', title: 'P-value outside 0 to 1', status: clean ? 'discrepancy' : 'extraction', severity: 'major', reported: m[0], explanation: 'A probability must lie between 0 and 1.', suggestion: 'A decimal point may be missing.', location })); });
  each(/(?<![A-Za-z])[pP]\s*(=|<)\s*\.?0*\.?0+(?![\d.])/g, m => add('p', m, location => finding({ area: 'reporting', title: 'P-value printed as zero', status: 'potential', severity: 'minor', reported: m[0], explanation: 'A P-value from these tests is never exactly zero. Software prints .000 when the value is below its display limit.', suggestion: 'Report p < .001.', location })));

  let lone = 0; each(new RegExp(String.raw`(?<![A-Za-z])[pP]\s*(?:=|<|>)=?\s*(?:0?\.\d+)`, 'g'), m => { if (lone >= 25 || !free('test', m.index, m.index + m[0].length) || !free('interval', m.index, m.index + m[0].length) || !free('coef', m.index, m.index + m[0].length)) return; lone++; add('p', m, location => finding({ area: 'reporting', title: 'P-value without a test statistic', status: 'insufficient', severity: 'insufficient', reported: m[0], explanation: 'No test statistic with degrees of freedom was found next to this P-value, so it cannot be recomputed.', suggestion: 'Report the statistic, its degrees of freedom, the estimate and an interval.', location })); });

  const order = (f: Finding) => (f.location?.page ?? 0) * 1e7 + (f.location?.start ?? 0);
  // What was looked at, so that "nothing found" is never mistaken for "everything is fine".
  const lonely = out.filter(f => f.title === 'P-value without a test statistic').length, notChecked = tab.coverage.reduce((a, c) => a + c.notChecked, 0) + lonely, judged = out.filter(f => ['consistent', 'consistent-rounding', 'potential', 'discrepancy', 'review'].includes(f.status) && f.area === 'statistics'), unread = out.filter(f => ['extraction', 'insufficient', 'unsupported'].includes(f.status)).length;
  const status: Coverage = judged.some(f => ['potential', 'discrepancy', 'review'].includes(f.status)) ? 'review' : judged.length ? (notChecked || unread ? 'partial' : 'consistent') : notChecked || unread ? 'failed' : 'none';
  return { findings: out.sort((a, b) => order(a) - order(b)), extracted: ex.sort((a, b) => a.start - b.start), coverage: { status, prose: ex.length - tab.tests.length, inTables: tab.tests.length, tables: tab.coverage, notChecked } };
}
export type { TestKind };
