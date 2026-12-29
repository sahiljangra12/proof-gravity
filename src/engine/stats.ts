import { chi2Sf, fSf, normIsf, normSf, tIsf, tSf } from './dist.ts';
import { divR, exact, fmt, fmtP, fmtR, gap, overlap, printed, r, roundsTo } from './num.ts';
import type { Printed, Range } from './num.ts';
import { finding } from './types.ts';
import type { Finding, Location } from './types.ts';

export type TestKind = 't' | 'z' | 'F' | 'chi2' | 'r';
export type Tail = 'two' | 'one';
export interface TestInput { kind: TestKind; stat: string; df1?: string | number; df2?: string | number; p?: string; op?: '=' | '<' | '>'; tail?: Tail; modifiers?: Modifier[]; clean?: boolean; location?: Location; quote?: string }
export type Modifier = 'one-sided' | 'adjusted' | 'robust' | 'bayesian' | 'bootstrap' | 'nonparametric' | 'sphericity' | 'survey';
export const MODIFIER_NOTE: Record<Modifier, string> = {
  'one-sided': 'The text mentions a one-sided test, so the one-sided P-value was used.',
  adjusted: 'The text mentions a multiple-testing adjustment. An adjusted P-value is not expected to match the unadjusted calculation.',
  robust: 'The text mentions robust or clustered standard errors. The reference distribution and its degrees of freedom may differ from the default.',
  bayesian: 'The text mentions a Bayesian analysis. Credible intervals and posterior quantities do not follow these formulas.',
  bootstrap: 'The text mentions a bootstrap or permutation procedure. Its P-values and intervals are not computed from a t, F or normal table.',
  nonparametric: 'The text mentions a rank-based or exact test. The normal approximation used here may differ from the reported procedure.',
  sphericity: 'The text mentions a sphericity correction. The printed degrees of freedom may be uncorrected.',
  survey: 'The text mentions survey weights or a complex design, which changes the degrees of freedom and standard errors.',
};
const BLOCK: Modifier[] = ['bayesian', 'bootstrap', 'nonparametric'];

/** P-value for a test statistic. */
export function pValue(kind: TestKind, x: number, df1 = NaN, df2 = NaN, tail: Tail = 'two'): number {
  const a = Math.abs(x);
  switch (kind) {
    case 't': return Math.min(1, (tail === 'two' ? 2 : 1) * tSf(a, df1));
    case 'z': return Math.min(1, (tail === 'two' ? 2 : 1) * normSf(a));
    case 'F': return x < 0 ? NaN : fSf(x, df1, df2) * (tail === 'one' ? 0.5 : 1);
    case 'chi2': return x < 0 ? NaN : chi2Sf(x, df1) * (tail === 'one' ? 0.5 : 1);
    case 'r': { if (a > 1) return NaN; if (a === 1) return 0; return Math.min(1, (tail === 'two' ? 2 : 1) * tSf(a * Math.sqrt(df1 / (1 - a * a)), df1)); }
  }
}
const FORMULA: Record<TestKind, string> = {
  t: 'p = 2 · P(T_df > |t|)', z: 'p = 2 · P(Z > |z|)', F: 'p = P(F(df1, df2) > F)', chi2: 'p = P(χ²(df) > χ²)', r: 't = r·√(df / (1 − r²)), then p = 2 · P(T_df > |t|)',
};
const NAME: Record<TestKind, string> = { t: 't test', z: 'z test', F: 'F test', chi2: 'Chi-square test', r: 'Correlation test' };
export const testLabel = (i: TestInput): string => ({ t: 't', z: 'z', F: 'F', chi2: 'χ²', r: 'r' }[i.kind] + (i.kind === 'z' ? '' : `(${i.df1 ?? '?'}${i.df2 !== undefined ? ', ' + i.df2 : ''})`) + ` = ${i.stat}`);

const dfRange = (v: string | number | undefined): Printed | null => { if (v === undefined || v === '') return null; const p = printed(v); if (!p) return null; return p.decimals ? p : exact(p.value); };

/** Checks one reported test: does the P-value follow from the statistic and its degrees of freedom? */
export function checkTest(i: TestInput): Finding {
  const mods = i.modifiers ?? [], tail: Tail = i.kind === 'F' || i.kind === 'chi2' ? 'two' : i.tail ?? (mods.includes('one-sided') ? 'one' : 'two'), name = NAME[i.kind], label = testLabel(i);
  const op = i.op ?? '=', base = { area: 'statistics' as const, location: i.location, reported: i.p !== undefined && i.p !== '' ? `p ${op} ${i.p}` : 'P-value not reported', inputs: label, formula: tail === 'one' ? FORMULA[i.kind].replace('2 · ', '') : FORMULA[i.kind] };
  const notes = mods.map(m => MODIFIER_NOTE[m]).join(' ') || undefined;
  const bad = (title: string, explanation: string, status: 'extraction' | 'insufficient' | 'discrepancy' = 'extraction') => finding({ ...base, title, status, severity: status === 'insufficient' ? 'insufficient' : status === 'discrepancy' ? 'major' : 'unresolved', explanation, note: notes, suggestion: 'Check the numbers against the document.' });
  const s = printed(i.stat), d1 = dfRange(i.df1), d2 = dfRange(i.df2);
  if (!s) return bad(`${name}: statistic could not be read`, `"${i.stat}" is not a number.`);
  if (i.kind !== 'z' && !d1) return bad(`${name}: degrees of freedom missing`, 'The P-value cannot be recomputed without the degrees of freedom.', 'insufficient');
  if (i.kind === 'F' && !d2) return bad(`${name}: second degrees of freedom missing`, 'An F test needs two degrees of freedom.', 'insufficient');
  if (d1 && d1.value <= 0 || d2 && d2.value <= 0) return bad(`${name}: impossible degrees of freedom`, 'Degrees of freedom must be greater than zero.', i.clean === false ? 'extraction' : 'discrepancy');
  if ((i.kind === 'F' || i.kind === 'chi2') && s.value < 0) return bad(`${name}: impossible statistic`, `A ${i.kind === 'F' ? 'F' : 'χ²'} statistic cannot be negative.`, i.clean === false ? 'extraction' : 'discrepancy');
  if (i.kind === 'r' && Math.abs(s.value) > 1) return bad('Correlation outside −1 to 1', 'A correlation coefficient cannot be larger than 1 in absolute value.', i.clean === false ? 'extraction' : 'discrepancy');
  const f = (x: number, a?: number, b?: number, tl: Tail = tail) => pValue(i.kind, x, a ?? d1?.value, b ?? d2?.value, tl);
  const range = (tl: Tail): Range => {
    let lo = s.value >= 0 ? Math.max(0, s.lo) : s.lo, hi = s.value >= 0 ? s.hi : Math.min(0, s.hi); if (s.value === 0) { lo = 0; hi = s.hi; }
    if (i.kind === 'r') { lo = Math.max(-1, lo); hi = Math.min(1, hi); }
    const ps: number[] = []; for (const x of [lo, hi]) for (const a of d1 ? [d1.lo, d1.hi] : [NaN]) for (const b of d2 ? [d2.lo, d2.hi] : [NaN]) if (!(a <= 0) && !(b <= 0)) ps.push(f(x, a, b, tl));
    return [Math.min(...ps), Math.max(...ps)];
  };
  const calc = f(s.value), rg = range(tail), assumptions = `${i.kind === 'F' || i.kind === 'chi2' ? 'Upper-tail' : tail === 'two' ? 'Two-sided' : 'One-sided'} test against the standard ${i.kind === 'z' ? 'normal' : i.kind === 'chi2' ? 'χ²' : i.kind === 'F' ? 'F' : 't'} distribution. Printed values were rounded, not truncated.`;
  const full = { ...base, recalculated: `p = ${fmtP(calc)}`, range: fmtR(rg, fmtP), assumptions, note: notes };
  if (i.p === undefined || i.p === '') return finding({ ...full, title: `${name}: P-value recomputed`, status: 'insufficient', severity: 'insufficient', explanation: `No P-value was reported to compare with. The statistic implies p = ${fmtP(calc)}.` });
  const p = printed(i.p);
  if (!p || p.value > 1 || p.value < 0) return finding({ ...full, title: `${name}: P-value could not be read`, status: 'extraction', severity: 'unresolved', explanation: `"${i.p}" is not a valid P-value.`, suggestion: 'Check the P-value against the document.' });
  const pr: Range = op === '=' ? [Math.max(0, p.lo), Math.min(1, p.hi)] : op === '<' ? [0, p.value] : [p.value, 1];
  const agree = (g: Range) => op === '<' ? g[0] < p.value : op === '>' ? g[1] > p.value : overlap(g, pr);
  const exactOk = op === '<' ? calc < p.value : op === '>' ? calc > p.value : roundsTo(calc, p);
  const diff = op === '=' ? `${fmtP(Math.abs(calc - p.value))} (reported ${p.raw})` : exactOk ? 'none' : `recomputed value is ${op === '<' ? 'not below' : 'not above'} ${p.raw}`;
  if (mods.some(m => BLOCK.includes(m)) && !exactOk) return finding({ ...full, difference: diff, title: `${name}: procedure not supported`, status: 'unsupported', severity: 'info', explanation: 'The passage describes a procedure whose P-value does not come from this formula, so no verdict is given.', suggestion: 'Recompute with the procedure the authors used.' });
  if (exactOk) return finding({ ...full, difference: diff, title: `${name}: P-value agrees`, status: 'consistent', severity: 'info', explanation: `The reported P-value follows from ${label}.` });
  if (agree(rg)) return finding({ ...full, difference: diff, title: `${name}: P-value agrees within rounding`, status: 'consistent-rounding', severity: 'info', explanation: `The statistic is printed to ${s.decimals} decimal${s.decimals === 1 ? '' : 's'}. Values that round to ${s.raw} give P-values from ${fmtR(rg, fmtP)}, which includes the reported value.` });
  const flip = op === '=' ? (p.value < 0.05) !== (calc < 0.05) && !(rg[0] < 0.05 && rg[1] >= 0.05) : op === '<' && p.value <= 0.05 && rg[0] >= 0.05;
  if (mods.some(m => m === 'adjusted' || m === 'robust' || m === 'sphericity' || m === 'survey')) return finding({ ...full, difference: diff, title: `${name}: P-value differs, but an adjustment is mentioned`, status: 'review', severity: 'unresolved', explanation: `The unadjusted calculation gives ${fmtP(calc)}. ${notes}`, suggestion: 'Confirm which P-value is printed and state the adjustment next to it.' });
  const symmetric = i.kind === 't' || i.kind === 'z' || i.kind === 'r';
  const other: Tail = tail === 'two' ? 'one' : 'two';
  if ((symmetric || tail === 'two') && agree(range(other))) return finding({ ...full, difference: diff, title: `${name}: P-value matches a ${other}-sided test`, status: 'potential', severity: flip ? 'major' : 'moderate', explanation: `A ${tail}-sided test gives ${fmtP(calc)}, but a ${other}-sided test gives ${fmtP(f(s.value, undefined, undefined, other))}, which matches the report.`, suggestion: `State whether the test was ${other}-sided, and why.` });
  if (op === '=' && p.decimals > 0 && Math.floor(rg[0] * 10 ** p.decimals + 1e-9) <= p.value * 10 ** p.decimals + 1e-6 && Math.floor(rg[1] * 10 ** p.decimals + 1e-9) >= p.value * 10 ** p.decimals - 1e-6)
    return finding({ ...full, difference: diff, title: `${name}: P-value looks truncated, not rounded`, status: 'potential', severity: 'minor', explanation: `The calculation gives ${fmtP(calc)}. Cutting off the digits instead of rounding gives the reported ${p.raw}.`, suggestion: `Report p = ${calc.toFixed(p.decimals)}.` });
  const st = i.clean === false ? 'extraction' as const : 'discrepancy' as const;
  return finding({ ...full, difference: diff, title: `${name}: P-value does not follow from the statistic`, status: st, severity: st === 'extraction' ? 'unresolved' : flip ? 'critical' : 'major', explanation: `${label} gives p = ${fmtP(calc)}. No value that rounds to ${s.raw} gives p ${op} ${p.raw}.${flip ? ' The result would fall on the other side of the 0.05 threshold.' : ''}`, suggestion: 'Check the statistic, the degrees of freedom and the P-value against the software output. One of the three is misprinted.', uncertainty: 'The check shows that the three numbers cannot all be right. It does not show which one is wrong.' });
}

export interface CiInput { est: string; lo: string; hi: string; level?: number; se?: string; df?: number; ratio?: boolean; p?: string; op?: '=' | '<' | '>'; modifiers?: Modifier[]; clean?: boolean; location?: Location; label?: string }
/** Checks a confidence interval against its estimate and, when given, the standard error and P-value. */
export function checkCi(i: CiInput): Finding[] {
  const out: Finding[] = [], e = printed(i.est), a = printed(i.lo), b = printed(i.hi), level = i.level ?? 95, name = i.label ?? 'Estimate', mods = i.modifiers ?? [];
  const rep = `${name} ${i.est}, ${level}% CI ${i.lo} to ${i.hi}`, base = { area: 'statistics' as const, location: i.location, reported: rep };
  if (!e || !a || !b) return [finding({ ...base, title: 'Confidence interval could not be read', status: 'extraction', severity: 'unresolved', explanation: 'One of the three numbers is not a number.' })];
  const conf = i.clean === false ? 'extraction' as const : 'discrepancy' as const, sevBad = conf === 'extraction' ? 'unresolved' as const : 'critical' as const;
  if (a.lo > b.hi) return [finding({ ...base, title: 'Interval limits are reversed', status: conf, severity: conf === 'extraction' ? 'unresolved' : 'major', explanation: 'The lower limit is larger than the upper limit.', suggestion: 'Check the order and the signs of the limits.' })];
  if (i.ratio && (a.hi <= 0 || e.hi <= 0)) return [finding({ ...base, title: 'Ratio measure is not positive', status: conf, severity: sevBad, explanation: 'Odds, risk and hazard ratios are greater than zero. The values may be on the log scale.' })];
  if (e.hi < a.lo || e.lo > b.hi) return [finding({ ...base, title: 'Estimate lies outside its confidence interval', status: mods.includes('bootstrap') || mods.includes('bayesian') ? 'review' : conf, severity: sevBad, difference: fmt(Math.max(a.value - e.value, e.value - b.value)), formula: 'lower limit ≤ estimate ≤ upper limit', explanation: `${i.est} is not between ${i.lo} and ${i.hi}, even after allowing for rounding.`, suggestion: 'Check the estimate and both limits against the software output.', uncertainty: 'The check does not show which of the three numbers is wrong.' })];
  const special = mods.find(m => m === 'bootstrap' || m === 'bayesian');
  if (special) return [finding({ ...base, title: 'Interval type not recomputed', status: 'unsupported', severity: 'info', explanation: MODIFIER_NOTE[special] + ' The estimate lies inside the interval; nothing else was checked.' })];
  const g = i.ratio ? (x: number) => Math.log(Math.max(x, 1e-12)) : (x: number) => x;
  if (i.ratio && (a.lo <= 0)) out.push(finding({ ...base, title: 'Lower limit too coarse to check symmetry', status: 'insufficient', severity: 'insufficient', explanation: 'The lower limit is printed with too few decimals to work on the log scale.' }));
  else {
    const mid: Range = [(g(a.lo) + g(b.lo)) / 2, (g(a.hi) + g(b.hi)) / 2], est: Range = [g(e.lo), g(e.hi)], inv = i.ratio ? Math.exp : (x: number) => x;
    const ok = overlap(mid, est), m = inv((g(a.value) + g(b.value)) / 2);
    out.push(finding({ ...base, title: ok ? 'Interval is centred on the estimate' : 'Interval is not centred on the estimate', status: ok ? (roundsTo(m, e) ? 'consistent' : 'consistent-rounding') : 'potential', severity: ok ? 'info' : 'moderate', formula: i.ratio ? 'estimate = √(lower × upper)' : 'estimate = (lower + upper) / 2', recalculated: `midpoint ${fmt(m)}`, range: fmtR([inv(mid[0]), inv(mid[1])]), difference: fmt(Math.abs(m - e.value)), assumptions: i.ratio ? 'Wald interval, symmetric on the log scale.' : 'Wald or t interval, symmetric around the estimate.', explanation: ok ? 'The interval has the shape expected from estimate ± margin.' : 'A standard interval would be centred here. Profile-likelihood, exact, transformed or bootstrap intervals need not be.', suggestion: ok ? undefined : 'State how the interval was computed, or correct the misprinted number.' }));
  }
  const alpha = 1 - level / 100, crit = i.df ? tIsf(alpha / 2, i.df) : normIsf(alpha / 2);
  const se = i.se ? printed(i.se) : null;
  if (se && se.value > 0) {
    const half: Range = [(g(Math.max(b.lo, 1e-12 * +!!i.ratio || b.lo)) - g(a.hi)) / 2, (g(b.hi) - g(i.ratio ? Math.max(a.lo, 1e-12) : a.lo)) / 2], exp: Range = [crit * Math.max(0, se.lo), crit * se.hi], ok = overlap(half, exp), near = !i.df && half[1] > exp[0] && half[0] < exp[1] * 1.35;
    out.push(finding({ ...base, title: ok ? 'Interval width agrees with the standard error' : 'Interval width does not match the standard error', inputs: `SE = ${i.se}${i.df ? `, df = ${i.df}` : ''}`, status: ok ? 'consistent' : near || mods.length ? 'review' : conf, severity: ok ? 'info' : near || mods.length ? 'unresolved' : 'major', formula: `half-width = ${fmt(crit, 3)} × SE`, recalculated: fmtR(exp), range: fmtR(half), difference: fmt(gap(half, exp)), assumptions: i.df ? `t distribution with ${i.df} degrees of freedom.` : 'Normal distribution, because no degrees of freedom were given.', explanation: ok ? 'The half-width of the interval equals the critical value times the standard error.' : near ? 'The interval is somewhat wider than the normal distribution gives. A t distribution with few degrees of freedom would do this.' : 'The half-width of the interval is not the critical value times the standard error.', suggestion: ok ? undefined : 'Check the standard error, the limits and the confidence level.' }));
  }
  const p = i.p ? printed(i.p) : null;
  if (p) {
    const nul = i.ratio ? 1 : 0, op = i.op ?? '=', pr: Range = op === '=' ? [p.lo, p.hi] : op === '<' ? [0, p.value] : [p.value, 1];
    const excl = a.lo > nul || b.hi < nul, incl = a.hi < nul && b.lo > nul, sig = pr[1] < alpha, non = pr[0] > alpha, bad = (excl && non) || (incl && sig);
    if (excl || incl) out.push(finding({ ...base, title: bad ? 'P-value and interval disagree' : 'P-value and interval agree', inputs: `p ${op} ${i.p}`, status: bad ? (mods.length ? 'review' : 'potential') : 'consistent', severity: bad ? 'major' : 'info', formula: `p < ${fmt(alpha, 2)} exactly when the interval excludes ${nul}`, assumptions: 'The interval and the P-value come from the same two-sided test.', explanation: bad ? `The interval ${excl ? 'excludes' : 'includes'} ${nul}, but the P-value is ${sig ? 'below' : 'above'} ${fmt(alpha, 2)}.` : `Both lead to the same reading at the ${fmt(alpha, 2)} level.`, suggestion: bad ? 'Say whether the two come from different tests, or correct one of them.' : undefined }));
  }
  return out;
}

/** Checks a percentage against its count and total. */
export function checkPercent(count: string, total: string, pct: string, location?: Location, clean = true): Finding {
  const k = printed(count), n = printed(total), p = printed(pct), base = { area: 'statistics' as const, location, reported: `${count} of ${total} (${pct.replace(/%$/, '')}%)`, formula: '100 × count / total' };
  if (!k || !n || !p) return finding({ ...base, title: 'Percentage could not be read', status: 'extraction', severity: 'unresolved', explanation: 'One of the numbers is not a number.' });
  if (n.value <= 0 || !Number.isInteger(n.value) || !Number.isInteger(k.value) || k.value < 0) return finding({ ...base, title: 'Counts are not whole numbers', status: 'insufficient', severity: 'insufficient', explanation: 'The check needs a whole count and a whole total greater than zero. Weighted counts are not supported.' });
  const calc = 100 * k.value / n.value, full = { ...base, recalculated: `${fmt(calc)}%`, range: fmtR([p.lo, p.hi]), difference: `${fmt(Math.abs(calc - p.value))} percentage points`, assumptions: 'Unweighted counts, and the printed total is the denominator.' };
  if (k.value > n.value) return finding({ ...full, title: 'Count is larger than the total', status: clean ? 'discrepancy' : 'extraction', severity: clean ? 'major' : 'unresolved', explanation: `${count} cannot be a part of ${total}.` });
  if (roundsTo(calc, p)) return finding({ ...full, title: 'Percentage agrees with the count', status: 'consistent', severity: 'info', explanation: `${count} of ${total} is ${fmt(calc, 2)}%.` });
  const unit = 10 ** -p.decimals;
  if (Math.abs(calc - p.value) <= unit * 1.0001) return finding({ ...full, title: 'Percentage is off by one in the last digit', status: 'potential', severity: 'minor', explanation: `${count} of ${total} is ${fmt(calc, 3)}%. Truncating instead of rounding can cause this.`, suggestion: `Report ${calc.toFixed(p.decimals)}%.` });
  return finding({ ...full, title: 'Percentage does not match the count', status: clean ? 'discrepancy' : 'extraction', severity: clean ? 'major' : 'unresolved', explanation: `${count} of ${total} is ${fmt(calc, 2)}%, not ${p.raw}%. A different denominator, such as cases without missing data, could explain it.`, suggestion: 'State the denominator, or correct the percentage.' });
}

export interface CoefInput { b: string; se: string; stat?: string; statKind?: 't' | 'z'; df?: string; p?: string; op?: '=' | '<' | '>'; modifiers?: Modifier[]; clean?: boolean; location?: Location }
/** Checks coefficient / SE = statistic, then the P-value. */
export function checkCoef(i: CoefInput): Finding[] {
  const out: Finding[] = [], b = printed(i.b), se = printed(i.se), base = { area: 'statistics' as const, location: i.location, inputs: `b = ${i.b}, SE = ${i.se}` };
  if (!b || !se) return [finding({ ...base, title: 'Coefficient or standard error could not be read', status: 'extraction', severity: 'unresolved', explanation: 'One of the numbers is not a number.' })];
  if (se.value <= 0) return [finding({ ...base, title: 'Standard error is not positive', status: se.value < 0 && i.clean !== false ? 'discrepancy' : 'insufficient', severity: se.value < 0 ? 'major' : 'insufficient', explanation: se.value < 0 ? 'A standard error cannot be negative.' : 'The standard error is printed as zero, so it has too few decimals to check.' })];
  const ratio = divR(r(b), [Math.max(1e-300, se.lo), se.hi]), calc = b.value / se.value, conf = i.clean === false ? 'extraction' as const : 'discrepancy' as const;
  if (i.stat) {
    const s = printed(i.stat); if (s) {
      const ok = overlap(ratio, r(s)), sign = overlap(ratio, [-s.hi, -s.lo]);
      out.push(finding({ ...base, title: ok ? 'Coefficient / SE agrees with the statistic' : 'Coefficient / SE does not match the statistic', reported: `statistic = ${i.stat}`, formula: 'statistic = b / SE', recalculated: fmt(calc), range: fmtR(ratio), difference: fmt(Math.abs(calc - s.value)), assumptions: 'The null value is 0 and the coefficient is not exponentiated.', status: ok ? (roundsTo(calc, s) ? 'consistent' : 'consistent-rounding') : sign ? 'potential' : conf, severity: ok ? 'info' : sign ? 'minor' : conf === 'extraction' ? 'unresolved' : 'major', explanation: ok ? 'The reported statistic lies in the range that the rounded coefficient and standard error allow.' : sign ? 'The size matches but the sign is reversed.' : 'No pair of values that round to the printed coefficient and standard error gives this statistic.', suggestion: ok ? undefined : 'Check whether the coefficient is standardised or exponentiated, or whether one number is misprinted.' }));
    }
  }
  if (i.p && !i.stat) {
    const p = printed(i.p), df = i.df ? Number(i.df) : Infinity; if (p) {
      const pv = (x: number) => Math.min(1, 2 * tSf(Math.abs(x), df)), lo = ratio[0] <= 0 && ratio[1] >= 0 ? 0 : Math.min(Math.abs(ratio[0]), Math.abs(ratio[1])), hi = Math.max(Math.abs(ratio[0]), Math.abs(ratio[1])), rg: Range = [pv(hi), pv(lo)], op = i.op ?? '=';
      const ok = op === '<' ? rg[0] < p.value : op === '>' ? rg[1] > p.value : overlap(rg, r(p)), soft = !i.df || !!i.modifiers?.length;
      out.push(finding({ ...base, title: ok ? 'P-value agrees with coefficient and SE' : 'P-value does not follow from coefficient and SE', reported: `p ${op} ${i.p}`, formula: 'p = 2 · P(T > |b / SE|)', recalculated: `p = ${fmtP(pv(calc))}`, range: fmtR(rg, fmtP), difference: fmtP(Math.abs(pv(calc) - p.value)), assumptions: i.df ? `t distribution with ${i.df} degrees of freedom.` : 'Normal approximation, because no degrees of freedom were given.', status: ok ? (op !== '=' || roundsTo(pv(calc), p) ? 'consistent' : 'consistent-rounding') : soft ? 'potential' : conf, severity: ok ? 'info' : soft ? 'moderate' : 'major', explanation: ok ? 'The reported P-value lies in the range that rounding allows.' : 'The reported P-value lies outside the range that rounding allows.' + (i.df ? '' : ' With a small sample, the t distribution gives larger P-values than the normal used here.'), note: i.modifiers?.map(m => MODIFIER_NOTE[m]).join(' ') || undefined }));
    }
  } else if (i.stat && i.p && !i.df && i.statKind === 't') {
    // Without degrees of freedom only a one-directional check is possible: a t distribution never gives a smaller P-value than the normal.
    const s = printed(i.stat), p = printed(i.p), op = i.op ?? '='; if (s && p) {
      const least = pValue('z', Math.abs(s.hi) > Math.abs(s.lo) ? s.hi : s.lo), low = pValue('z', s.value), tooSmall = (op === '=' && p.hi < least) || (op === '<' && p.value <= least);
      out.push(finding({ ...base, title: tooSmall ? 'P-value is smaller than any t distribution allows' : 'P-value cannot be fully checked without degrees of freedom', reported: `t = ${i.stat}, p ${op} ${i.p}`, formula: 'P(T_df > |t|) ≥ P(Z > |t|) for every df', recalculated: `p is at least ${fmtP(low)}`, status: tooSmall ? conf : 'insufficient', severity: tooSmall ? 'major' : 'insufficient', assumptions: 'Two-sided t test with unknown degrees of freedom.', explanation: tooSmall ? 'Even with unlimited degrees of freedom the P-value would be larger than reported.' : 'The reported P-value is possible for some degrees of freedom. They are not printed next to the statistic.', suggestion: tooSmall ? 'Check whether the test was one-sided, or correct the misprinted number.' : 'Report the degrees of freedom.' }));
    }
  } else if (i.stat && i.p) out.push(checkTest({ kind: i.df ? 't' : 'z', stat: i.stat, df1: i.df, p: i.p, op: i.op, modifiers: i.modifiers, clean: i.clean, location: i.location }));
  if (!out.length) out.push(finding({ ...base, title: 'Nothing to compare', status: 'insufficient', severity: 'insufficient', recalculated: `b / SE = ${fmt(calc)}`, explanation: 'Give a test statistic or a P-value to check against.' }));
  return out;
}

/** GRIM: can a mean of n whole-number scores print as this value? (Brown and Heathers, 2017) */
export function grim(mean: string, n: number, items = 1): { possible: boolean | null; nearest: number[]; reason: string } {
  const m = printed(mean); if (!m || !(n > 0) || !Number.isInteger(n) || !(items > 0) || !Number.isInteger(items)) return { possible: null, nearest: [], reason: 'Give a mean, a whole sample size and a whole number of items.' };
  const N = n * items, k = Math.round(m.value * N), near = [k - 1, k, k + 1].map(x => x / N).filter(x => roundsTo(x, m));
  const opts = [Math.floor(m.value * N) / N, Math.ceil(m.value * N) / N];
  if (N >= 10 ** m.decimals) return { possible: true, nearest: opts, reason: `With ${N} scores and ${m.decimals} decimals every mean is possible, so the test has no power here.` };
  return { possible: near.length > 0, nearest: opts, reason: near.length ? `A total of ${Math.round(near[0] * N)} over ${N} scores gives this mean.` : `No whole-number total over ${N} scores rounds to ${mean}. The closest possible means are ${opts.map(x => x.toFixed(m.decimals + 1)).join(' and ')}.` };
}
