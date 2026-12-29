import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CASES, SAMPLE_CSV, SAMPLE_PAPER } from '../../src/data/cases';
import { LIBRARY } from '../../src/data/library';
import { BENCH, scoreAnswers } from '../../src/data/benchmark';
import { CAUSAL_DESIGNS, DESIGNS } from '../../src/data/methodology';
import { STUDIES } from '../../src/data/calendar';
import { CALCS } from '../../src/engine/calc';
import { checkDocument } from '../../src/engine/extract';
import { reviewDocument } from '../../src/engine/document';
import { auditTable } from '../../src/engine/data';
import { parseCsv } from '../../src/engine/table';
import { cmMetrics } from '../../src/engine/ml';
import { pValue, grim } from '../../src/engine/stats';
import { power, sampleSize } from '../../src/engine/power';
import { metaAnalysis } from '../../src/engine/meta';
import { tIsf } from '../../src/engine/dist';
import { runCase } from '../../src/data/run-case';
const refs = Object.keys(JSON.parse(readFileSync('src/data/refs-list.json', 'utf8')));
const doc = (t: string) => ({ name: 'x', pages: [t], method: 'text', reliability: '' });
describe('case studies', () => {
  it.each(CASES.map(c => [c.id, c] as const))('%s: the finding appears before and is gone after', (_id, c) => {
    const b = runCase(c, 'before'), a = runCase(c, 'after'), hit = (r: typeof b) => r.find(f => f.title.includes(c.expected)); expect(hit(b), JSON.stringify(b.map(f => f.title))).toBeTruthy(); expect(hit(b)!.status).toBe(c.expectStatus === 'mismatch' ? 'potential' : c.expectStatus);
    if (!['correct-t-test', 'rounding'].includes(c.id)) expect(hit(a)).toBeFalsy(); expect(a.filter(f => ['critical', 'major', 'moderate'].includes(f.severity)).map(f => f.title)).toEqual([]);
  });
});
it('library examples are recomputed', () => {
  const V: Record<string, number> = { probability: .009 / (.009 + .0495), 'statistical-inference': 5.2 / Math.sqrt(40), 'experimental-design': power({ design: 'two-means', effect: .5, n: 64, alpha: .05, tails: 2 }), sampling: 1000 / (1 + 19 * .05), 'confidence-intervals': tIsf(.025, 39) * 5.2 / Math.sqrt(40), 'hypothesis-testing': pValue('t', 2.1, 28), 'multiple-testing': 1 - .95 ** 20, 'statistical-power': sampleSize({ design: 'two-means', effect: .5, alpha: .05, tails: 2 }, .8), regression: .52 / .21, 'causal-inference': (15 - 10) - (11 - 8), 'missing-data': Math.sqrt(.04 + 1.2 * .01), 'measurement-error': .8 * 4 / 5, 'selection-bias': .1 / (1 - .81), reproducibility: .5 * 10 ** -2, replication: .45 / Math.sqrt(.05), 'meta-analysis': metaAnalysis([{ label: '', y: .3, se: .1 }, { label: '', y: .6, se: .2 }])!.fixed.est, 'ml-validation': 2 * .8 * .6 / 1.4, 'research-transparency': 4 / 6, 'responsible-ai': .9 - .6, 'research-reporting': pValue('t', 2.09, 76) };
  expect(LIBRARY).toHaveLength(20); for (const a of LIBRARY) { expect(V[a.slug], a.slug).toBeDefined(); expect(V[a.slug].toFixed(a.calc!.digits), a.slug).toBe(a.calc!.value.toFixed(a.calc!.digits)); for (const r of a.refs) expect(refs).toContain(r); }
});
it('benchmark numbers are recomputed', () => {
  const V: Record<string, number> = { SR1: pValue('t', 2.1, 28), RI1: .52 / .21, CI1: Math.sqrt(1.1 * 2.95), PR1: 100 * .009 / .0585, PR2: 1 - .95 ** 20, BA1: 9 / 14, MD1: Math.sqrt(.052), CA1: 2, RD1: sampleSize({ design: 'two-means', effect: .5, alpha: .05, tails: 2 }, .8), DU1: 1220, MC1: .96 / 1.4, NC1: cmMetrics({ tp: 90, fp: 30, fn: 10, tn: 870 }).precision, NC2: .36 };
  for (const b of BENCH) if (b.type === 'number') expect(Math.abs(V[b.id] - (b.answer as number)), b.id).toBeLessThanOrEqual(b.tol!); expect(grim('3.45', 28).possible).toBe(false); expect(new Set(BENCH.map(b => b.cat)).size).toBe(14);
  const s = scoreAnswers({ ...Object.fromEntries(BENCH.map(b => [b.id, b.answer])), SR2: 'B) because', PR1: '15.4%', RI2: 'A' }); expect(s.filter(x => x.correct).length).toBe(BENCH.length - 1);
});
it('every citation key and tool link resolves', () => { for (const c of CALCS) for (const r of c.refs) expect(refs).toContain(r); for (const d of CAUSAL_DESIGNS) for (const r of d.refs) expect(refs).toContain(r); expect(DESIGNS).toHaveLength(12); expect(STUDIES).toHaveLength(12); });
it('the sample paper gives exactly the planted errors', () => {
  const f = checkDocument(doc(SAMPLE_PAPER)).findings, bad = f.filter(x => !['consistent', 'consistent-rounding', 'insufficient'].includes(x.status)).map(x => x.title + ' | ' + x.reported);
  expect(bad).toEqual(['P-value does not follow from the statistic', 'Percentage does not match the count', 'Estimate lies outside its confidence interval', 'does not match the statistic'].map(t => expect.stringContaining(t)));
  const r = reviewDocument(doc(SAMPLE_PAPER)); expect(r.sections.map(s => s.key)).toEqual(['abstract', 'introduction', 'methods', 'results', 'discussion', 'funding', 'references']); expect(r.findings.some(x => x.reported?.includes('38 minutes') || x.title.includes('Causal'))).toBe(true);
  const d = auditTable(parseCsv(SAMPLE_CSV)); expect(d.duplicates.extra).toBe(2); expect(d.findings.some(x => /impossible/.test(x.title))).toBe(true); expect(d.findings.some(x => /invalid date/.test(x.title))).toBe(true);
});
