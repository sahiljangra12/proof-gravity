// @ts-nocheck
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as D from '../../src/engine/dist';
import { CALCS, adjust } from '../../src/engine/calc';
import { pValue } from '../../src/engine/stats';
import { power } from '../../src/engine/power';
import { metaAnalysis } from '../../src/engine/meta';
import { classMetrics, regMetrics } from '../../src/engine/ml';
import { auditTable, mean, quantile, variance } from '../../src/engine/data';
const each = (rows: any): any => it.each(rows);
const R = JSON.parse(readFileSync('validation/fixtures/reference.json', 'utf8'));
// Tolerances fixed before comparison: relative 1e-8 for distributions, 1e-7 for quantiles and derived statistics, 1e-6 for noncentral power.
const near = (a: number, b: number | null, rel: number, abs = 1e-13) => { if (b === null) return expect(Number.isNaN(a)).toBe(true); expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b))); };
const run = (id: string, v: Record<string, unknown>) => CALCS.find(c => c.id === id)!.run(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)]))).values!;
describe('distributions against SciPy', () => {
  each(R.p.map((x: any[], i: number) => [i, ...x]))('p #%i %s x=%s df=%s,%s', (_i, k, x, a, b, p) => near(pValue(k, x, a ?? undefined, b ?? undefined), p, 1e-8, 1e-300));
  each(R.isf.map((x: any[], i: number) => [i, ...x]))('quantile #%i %s p=%s', (_i, k, p, a, b, q) => near(k === 'z' ? D.normIsf(p) : k === 't' ? D.tIsf(p, a) : k === 'chi2' ? D.chi2Isf(p, a) : D.fIsf(p, a, b), q, 1e-7, 1e-10));
});
describe('calculators against SciPy and statsmodels', () => {
  each(R.ttest)('t test %#', (m1, s1, n1, m2, s2, n2, eq, t, p) => { const o = run('t-test', { kind: eq ? 'student' : 'welch', m1, s1, n1, m2, s2, n2, tails: 2 }); near(o.t, t, 1e-7); near(o.p, p, 1e-7, 1e-300); });
  each(R.chi2)('chi-square %#', (T, x, df, p) => { const o = run('chi-square', { table: T.map((r: number[]) => r.join(' ')).join('\n') }); near(o.x, x, 1e-7); expect(o.df).toBe(df); near(o.p, p, 1e-7, 1e-300); });
  each(R.anova)('ANOVA %#', (g, F, p) => { const o = run('anova', { groups: g.map((r: number[]) => r.join(' ')).join('\n') }); near(o.F, F, 1e-7); near(o.p, p, 1e-6, 1e-300); });
  each(R.wilson)('Wilson %i/%i', (k, n, lo, hi) => { const o = run('confidence-interval', { kind: 'prop', k, n, level: 95 }); near(o.lo, lo, 1e-7, 1e-12); near(o.hi, hi, 1e-7); });
  each(R.ratio)('OR and RR %#', (a, b, c, d, o, ol, oh, op, r, rl, rh, rp) => { const x = run('odds-ratio', { a, b, c, d, level: 95 }), y = run('risk-ratio', { a, b, c, d, level: 95 }); [[x.e, o], [x.lo, ol], [x.hi, oh], [y.e, r], [y.lo, rl], [y.hi, rh]].forEach(([p, q]) => near(p, q, 1e-7)); near(x.p, op, 1e-6, 1e-15); near(y.p, rp, 1e-6, 1e-15); });
  each(R.corr)('correlation %#', (r, n, p, lo, hi) => { const o = run('correlation', { r, n, level: 95 }); near(o.p, p, 1e-6, 1e-300); near(o.lo, lo, 1e-7, 1e-10); near(o.hi, hi, 1e-7, 1e-10); });
  each(R.power)('power %s effect=%s %s %s alpha=%s n=%s tails=%s', (design, effect, p2, groups, alpha, n, tails, p) => near(power({ design, effect, p2: p2 ?? undefined, groups: groups ?? undefined, alpha, n, tails }), p, 1e-6, 1e-7));
  each(R.adjust)('adjusted P-values %#', (p, a, h, s, b) => { const o = adjust(p); p.forEach((_: number, i: number) => { near(o.bonferroni[i], a[i], 1e-10); near(o.holm[i], h[i], 1e-10); near(o.hochberg[i], s[i], 1e-10); near(o.bh[i], b[i], 1e-10); }); });
  each(R.meta)('meta-analysis %#', (y, se, fe, sfe, re, sre, q, t2, hk) => { const m = metaAnalysis(y.map((v: number, i: number) => ({ label: '', y: v, se: se[i] })))!; near(m.fixed.est, fe, 1e-9); near(m.fixed.se, sfe, 1e-9); near(m.Q, q, 1e-8); near(m.tau2, Math.max(0, t2), 1e-7, 1e-12); if (t2 > 0) { near(m.random.est, re, 1e-8); near(m.random.se, sre, 1e-8); near(m.hksj!.se, hk, 1e-7); } });
  each(R.ml)('classification metrics %#', (y, s, m) => { const o = classMetrics(y, s).metrics; for (const k in m) near(o[k], m[k], 1e-9, 1e-12); });
  each(R.reg)('regression metrics %#', (y, p, m) => { const o = regMetrics(y, p); for (const k in m) near(o[k], m[k], 1e-9); });
  each(R.summary)('column summaries %#', (x, m, s, q1, q2, q3, dup) => { const z = [...x].sort((a: number, b: number) => a - b); near(mean(x), m, 1e-10); near(Math.sqrt(variance(x)), s, 1e-9); near(quantile(z, .25), q1, 1e-10); near(quantile(z, .5), q2, 1e-10); near(quantile(z, .75), q3, 1e-10); expect(auditTable({ name: 'x', columns: ['v'], rows: x.map((v: number) => [v]) }).duplicates.extra).toBe(dup); });
});
