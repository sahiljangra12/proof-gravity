// Probability distributions. Written from the standard series and continued-fraction forms
// (Abramowitz & Stegun 6.1, 6.5, 26.5; Lentz's method) and checked against SciPy in tests/unit/reference.test.ts.
const EPS = 1e-16, TINY = 1e-300;

export function lgamma(x: number): number {
  if (x <= 0 && Number.isInteger(x)) return Infinity;
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  if (x < 15) { let s = 0; while (x < 15) { s += Math.log(x); x++; } return lgamma(x) - s; }
  const i = 1 / x, j = i * i;
  return (x - 0.5) * Math.log(x) - x + 0.9189385332046727 + i * (1 / 12 - j * (1 / 360 - j * (1 / 1260 - j * (1 / 1680 - j * (1 / 1188)))));
}

/** Regularised lower (P) and upper (Q) incomplete gamma. Both tails are computed directly so tiny values keep their precision. */
export function gammaPQ(a: number, x: number): [number, number] {
  if (!(a > 0) || Number.isNaN(x)) return [NaN, NaN];
  if (x <= 0) return [0, 1];
  if (x === Infinity) return [1, 0];
  const front = Math.exp(a * Math.log(x) - x - lgamma(a));
  if (x < a + 1) {
    let term = 1 / a, sum = term, n = a;
    for (let i = 0; i < 100000; i++) { n++; term *= x / n; sum += term; if (term < sum * EPS) break; }
    const p = Math.min(1, front * sum); return [p, 1 - p];
  }
  let b = x + 1 - a, c = 1 / TINY, d = 1 / b, h = d;
  for (let i = 1; i < 100000; i++) {
    const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < TINY) d = TINY;
    c = b + an / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3 * EPS) break;
  }
  const q = Math.min(1, front * h); return [1 - q, q];
}

function betacf(a: number, b: number, x: number): number {
  let c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < TINY) d = TINY; d = 1 / d; let h = d;
  for (let m = 1; m < 100000; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 3 * EPS) break;
  }
  return h;
}
/** Regularised incomplete beta I_x(a,b). `y` is 1-x, passed separately so it is not lost to rounding. */
export function betaI(a: number, b: number, x: number, y = 1 - x): number {
  if (!(a > 0) || !(b > 0) || Number.isNaN(x)) return NaN;
  if (x <= 0) return 0; if (y <= 0) return 1;
  const lx = x > 0.5 ? Math.log1p(-y) : Math.log(x), ly = x > 0.5 ? Math.log(y) : Math.log1p(-x);
  const f = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * lx + b * ly);
  return x < (a + 1) / (a + b + 2) ? f * betacf(a, b, x) / a : 1 - f * betacf(b, a, y) / b;
}

export const normSf = (z: number): number => z < 0 ? 1 - normSf(-z) : z === Infinity ? 0 : 0.5 * gammaPQ(0.5, z * z / 2)[1];
export const normCdf = (z: number): number => normSf(-z);
export const normPdf = (z: number): number => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
export const tSf = (t: number, df: number): number => {
  if (df === Infinity) return normSf(t); if (!(df > 0) || Number.isNaN(t)) return NaN;
  if (t < 0) return 1 - tSf(-t, df); if (t === Infinity) return 0;
  const t2 = t * t; return 0.5 * betaI(df / 2, 0.5, df / (df + t2), t2 / (df + t2));
};
export const tCdf = (t: number, df: number): number => tSf(-t, df);
export const tPdf = (t: number, df: number): number => Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2) - 0.5 * Math.log(df * Math.PI) - (df + 1) / 2 * Math.log1p(t * t / df));
export const fSf = (f: number, d1: number, d2: number): number => !(d1 > 0) || !(d2 > 0) || Number.isNaN(f) ? NaN : f <= 0 ? 1 : f === Infinity ? 0 : betaI(d2 / 2, d1 / 2, d2 / (d2 + d1 * f), d1 * f / (d2 + d1 * f));
export const chi2Sf = (x: number, df: number): number => !(df > 0) || Number.isNaN(x) ? NaN : x <= 0 ? 1 : gammaPQ(df / 2, x / 2)[1];

/** Solves sf(x) = p for a decreasing function by bracketing and bisection. */
function solve(sf: (x: number) => number, p: number, lo: number, hi: number): number {
  while (sf(hi) > p && hi < 1e300) hi = hi > 0 ? hi * 2 : 1;
  while (sf(lo) < p && lo > -1e300) lo = lo < 0 ? lo * 2 : -1;
  for (let i = 0; i < 400; i++) { const m = (lo + hi) / 2; if (m === lo || m === hi) break; if (sf(m) > p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const edge = (p: number, lo: number, hi: number) => p === 0 ? hi : p === 1 ? lo : p > 0 && p < 1 ? null : NaN;
export const normIsf = (p: number): number => edge(p, -Infinity, Infinity) ?? (p > 0.5 ? -normIsf(1 - p) : solve(normSf, p, 0, 10));
export const tIsf = (p: number, df: number): number => !(df > 0) ? NaN : edge(p, -Infinity, Infinity) ?? (p > 0.5 ? -tIsf(1 - p, df) : p === 0.5 ? 0 : solve(t => tSf(t, df), p, 0, 10));
export const fIsf = (p: number, a: number, b: number): number => !(a > 0 && b > 0) ? NaN : edge(p, 0, Infinity) ?? solve(x => fSf(x, a, b), p, 0, 10);
export const chi2Isf = (p: number, df: number): number => !(df > 0) ? NaN : edge(p, 0, Infinity) ?? solve(x => chi2Sf(x, df), p, 0, df + 10);

/** P(T > t) for the noncentral t, by integrating the normal tail over the chi density (Simpson). */
export function nctSf(t: number, df: number, nc: number): number {
  // T = (Z + nc) / S with S = sqrt(V/df). Density of S is evaluated on the log scale.
  const lc = Math.log(2) + (df / 2) * Math.log(df / 2) - lgamma(df / 2), n = 2000;
  const sd = 1 / Math.sqrt(2 * df), lo = Math.max(0, 1 - 12 * sd - 0.0), hi = 1 + 14 * sd + (df < 3 ? 6 : 0), h = (hi - lo) / n; let s = 0;
  for (let i = 0; i <= n; i++) { const x = lo + i * h; const d = x === 0 ? (df === 1 ? Math.exp(lc) : 0) : Math.exp(lc + (df - 1) * Math.log(x) - df * x * x / 2); s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * d * normSf(t * x - nc); }
  return Math.min(1, Math.max(0, s * h / 3));
}
/** P(F > f) for the noncentral F: Poisson mixture of central beta terms. */
export function ncfSf(f: number, d1: number, d2: number, nc: number): number {
  const x = d1 * f / (d2 + d1 * f), y = d2 / (d2 + d1 * f), L = nc / 2, mid = Math.floor(L); let sum = 0;
  const w = (j: number) => Math.exp(-L + (L > 0 ? j * Math.log(L) : j === 0 ? 0 : -Infinity) - lgamma(j + 1));
  for (let j = mid; j >= 0; j--) { const k = w(j); sum += k * betaI(d2 / 2, d1 / 2 + j, y, x); if (k < 1e-17) break; }
  for (let j = mid + 1; j < mid + 5000; j++) { const k = w(j); sum += k * betaI(d2 / 2, d1 / 2 + j, y, x); if (k < 1e-17) break; }
  return Math.min(1, sum);
}
