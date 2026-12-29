import { chi2Sf, normIsf, normSf, tIsf } from './dist.ts';
export interface Study { label: string; y: number; se: number }
export interface Pooled { est: number; se: number; lo: number; hi: number; p: number }
export interface MetaResult { k: number; fixed: Pooled; random: Pooled; hksj: { se: number; lo: number; hi: number } | null; Q: number; df: number; pQ: number; I2: number; tau2: number; pi: [number, number] | null; wF: number[]; wR: number[] }
/** Inverse-variance pooling. Between-study variance: DerSimonian and Laird (1986). HKSJ: Hartung-Knapp-Sidik-Jonkman. */
export function metaAnalysis(s: Study[], level = 0.95): MetaResult | null {
  if (s.length < 2 || s.some(x => !(x.se > 0) || !Number.isFinite(x.y))) return null;
  const k = s.length, z = normIsf((1 - level) / 2), pool = (w: number[]): Pooled => { const W = w.reduce((a, b) => a + b, 0), est = w.reduce((a, b, i) => a + b * s[i].y, 0) / W, se = Math.sqrt(1 / W); return { est, se, lo: est - z * se, hi: est + z * se, p: 2 * normSf(Math.abs(est / se)) }; };
  const wF = s.map(x => 1 / x.se ** 2), fixed = pool(wF), Q = wF.reduce((a, w, i) => a + w * (s[i].y - fixed.est) ** 2, 0), df = k - 1, W = wF.reduce((a, b) => a + b, 0), C = W - wF.reduce((a, b) => a + b * b, 0) / W, tau2 = Math.max(0, (Q - df) / C), wR = s.map(x => 1 / (x.se ** 2 + tau2)), random = pool(wR), WR = wR.reduce((a, b) => a + b, 0);
  const q = wR.reduce((a, w, i) => a + w * (s[i].y - random.est) ** 2, 0) / df, hs = Math.sqrt(q / WR), tc = tIsf((1 - level) / 2, df), hksj = { se: hs, lo: random.est - tc * hs, hi: random.est + tc * hs };
  const half = k > 2 ? tIsf((1 - level) / 2, k - 2) * Math.sqrt(tau2 + random.se ** 2) : NaN; return { k, fixed, random, hksj, Q, df, pQ: chi2Sf(Q, df), I2: Q > 0 ? Math.max(0, (Q - df) / Q) * 100 : 0, tau2, pi: k > 2 ? [random.est - half, random.est + half] : null, wF: wF.map(w => 100 * w / W), wR: wR.map(w => 100 * w / WR) };
}
export const leaveOneOut = (s: Study[]): { label: string; r: Pooled; I2: number }[] => s.length < 3 ? [] : s.map((x, i) => { const m = metaAnalysis(s.filter((_, j) => j !== i))!; return { label: x.label, r: m.random, I2: m.I2 }; });
