import { fIsf, ncfSf, nctSf, normCdf, normIsf, tIsf } from './dist.ts';
export type Design = 'two-means' | 'one-mean' | 'two-props' | 'correlation' | 'anova';
export interface PowerInput { design: Design; effect: number; p2?: number; groups?: number; alpha: number; n: number; tails: 1 | 2; ratio?: number }
/** Power of a planned test. `n` is per group for two-group and ANOVA designs, and the total otherwise. */
export function power(i: PowerInput): number {
  const { alpha, tails, effect } = i, a = alpha / tails, n = i.n;
  switch (i.design) {
    case 'one-mean': { if (n < 2) return NaN; const df = n - 1, nc = Math.abs(effect) * Math.sqrt(n), c = tIsf(a, df); return nctSf(c, df, nc) + (tails === 2 ? 1 - nctSf(-c, df, nc) : 0); }
    case 'two-means': { const m = n * (i.ratio ?? 1), df = n + m - 2; if (df < 1) return NaN; const nc = Math.abs(effect) * Math.sqrt(n * m / (n + m)), c = tIsf(a, df); return nctSf(c, df, nc) + (tails === 2 ? 1 - nctSf(-c, df, nc) : 0); }
    case 'two-props': { const p1 = effect, p2 = i.p2!, h = Math.abs(2 * Math.asin(Math.sqrt(p1)) - 2 * Math.asin(Math.sqrt(p2))), m = n * (i.ratio ?? 1), nc = h * Math.sqrt(n * m / (n + m)), c = normIsf(a); return normCdf(nc - c) + (tails === 2 ? normCdf(-nc - c) : 0); }
    case 'correlation': { if (n < 4) return NaN; const nc = Math.atanh(Math.abs(effect)) * Math.sqrt(n - 3), c = normIsf(a); return normCdf(nc - c) + (tails === 2 ? normCdf(-nc - c) : 0); }
    case 'anova': { const k = i.groups!, d1 = k - 1, d2 = k * (n - 1); if (d2 < 1) return NaN; return ncfSf(fIsf(alpha, d1, d2), d1, d2, effect * effect * k * n); }
  }
}
/** Smallest whole n that reaches the target power. */
export function sampleSize(i: Omit<PowerInput, 'n'>, target: number): number { const f = (n: number) => power({ ...i, n }); let lo = 2, hi = 4; while (!(f(hi) >= target)) { lo = hi; hi *= 2; if (hi > 5e6) return NaN; } if (f(lo) >= target) return lo; while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (f(m) >= target) hi = m; else lo = m; } return hi; }
