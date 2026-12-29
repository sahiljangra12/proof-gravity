"""Reference values from SciPy, statsmodels, scikit-learn and pandas. No ProofGravity code is used here.
Usage: python validation/python/make_reference.py [--check]   (--check compares with the stored file)"""
import json, sys, pathlib, warnings
import numpy as np, pandas as pd
from scipy import stats
from statsmodels.stats.power import TTestIndPower, TTestPower, FTestAnovaPower, NormalIndPower
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.proportion import proportion_confint
from statsmodels.stats.contingency_tables import Table2x2
from statsmodels.stats.meta_analysis import combine_effects
import sklearn.metrics as sk
import mpmath as mp
mp.mp.dps = 40
warnings.filterwarnings("ignore")
rng = np.random.default_rng(20261229)
# SciPy 1.18 loses digits for F quantiles at p = 1e-12 (its own tail at that quantile is off by 1e-5), so quantiles below 1e-9 are refined at 40 digits.
def f_isf(p, a, b):
    x = stats.f.isf(p, a, b)
    if p >= 1e-9: return float(x)
    g = lambda y: mp.log(mp.betainc(mp.mpf(b) / 2, mp.mpf(a) / 2, 0, b / (b + a * mp.e ** y), regularized=True)) - mp.log(mp.mpf(p))
    return float(mp.e ** mp.findroot(g, mp.log(x)))
# statsmodels returns NaN when a noncentral t tail underflows. The same probability is then integrated directly.
def one_mean(d, n, t):
    v = TTestPower().power(d, n, .05, alternative="two-sided" if t == 2 else "larger")
    if not np.isnan(v): return float(v)
    df, nc = n - 1, mp.mpf(d) * mp.sqrt(n); c = mp.mpf(float(stats.t.isf(.05 / t, df))); k = 2 * mp.power(mp.mpf(df) / 2, mp.mpf(df) / 2) / mp.gamma(mp.mpf(df) / 2)
    w = 12 / mp.sqrt(2 * df)
    return float(mp.quad(lambda s: k * s ** (df - 1) * mp.e ** (-df * s * s / 2) * (mp.ncdf(nc - c * s) + (mp.ncdf(-nc - c * s) if t == 2 else 0)), mp.linspace(max(0, 1 - w), 1 + w, 9)))
out = {"versions": {"numpy": np.__version__}, "p": [], "isf": [], "ttest": [], "chi2": [], "anova": [], "wilson": [], "ratio": [], "corr": [], "power": [], "adjust": [], "meta": [], "ml": [], "reg": [], "summary": []}
f = float
dfs = [1, 2, 3, 5, 9.4, 28, 118.7, 1000, 1e6]
for df in dfs:
    for x in [0, 0.01, 0.7, 1.96, 2.1, 5, 12, 40]:
        out["p"].append(["t", x, df, None, f(min(1, 2 * stats.t.sf(x, df)))])
for x in [0, 1e-6, 0.3, 1, 1.644854, 1.959964, 2.575829, 4, 8, 15, 37]:
    out["p"].append(["z", x, None, None, f(min(1, 2 * stats.norm.sf(x)))])
for d1 in [1, 2, 3, 7, 40]:
    for d2 in [1, 4, 57, 57.3, 2000]:
        for x in [0.01, 0.9, 3.1, 11, 90]:
            out["p"].append(["F", x, d1, d2, f(stats.f.sf(x, d1, d2))])
for df in [1, 2, 5, 17, 100, 900]:
    for q in [0.001, 0.2, 0.9, 1, 1.3, 2.5, 6]:
        out["p"].append(["chi2", q * df, df, None, f(stats.chi2.sf(q * df, df))])
for df in [2, 10, 38, 500]:
    for r in [0, 0.05, -0.31, 0.6, 0.95, 0.9999]:
        t = abs(r) * np.sqrt(df / (1 - r * r)); out["p"].append(["r", r, df, None, f(min(1, 2 * stats.t.sf(t, df)))])
for p in [1e-12, 1e-5, 0.005, 0.025, 0.05, 0.2, 0.5, 0.9, 0.999]:
    out["isf"].append(["z", p, None, None, f(stats.norm.isf(p))])
    for df in [1, 4, 30, 500]: out["isf"].append(["t", p, df, None, f(stats.t.isf(p, df))]); out["isf"].append(["chi2", p, df, None, f(stats.chi2.isf(p, df))]); out["isf"].append(["F", p, 3, df, f_isf(p, 3, df)])
for _ in range(40):
    n1, n2 = rng.integers(3, 200, 2); m1, m2 = rng.normal(10, 3, 2).round(2); s1, s2 = rng.uniform(.5, 6, 2).round(2)
    for eq in (True, False):
        r = stats.ttest_ind_from_stats(m1, s1, n1, m2, s2, n2, equal_var=eq); out["ttest"].append([f(m1), f(s1), int(n1), f(m2), f(s2), int(n2), eq, f(r.statistic), f(r.pvalue)])
for _ in range(30):
    T = rng.integers(1, 80, (int(rng.integers(2, 5)), int(rng.integers(2, 5)))); r = stats.chi2_contingency(T, correction=False); out["chi2"].append([T.tolist(), f(r[0]), int(r[2]), f(r[1])])
for _ in range(25):
    g = [rng.normal(rng.uniform(0, 3), 2, int(rng.integers(4, 40))) for _ in range(int(rng.integers(2, 6)))]; r = stats.f_oneway(*g); out["anova"].append([[[f(x.mean()), f(x.std(ddof=1)), len(x)] for x in g], f(r[0]), f(r[1])])
for n in [1, 5, 40, 333, 10000]:
    for q in [0, .03, .5, .9, 1]:
        k = int(round(q * n)); lo, hi = proportion_confint(k, n, .05, "wilson"); out["wilson"].append([k, n, f(lo), f(hi)])
for _ in range(30):
    a, b, c, d = map(int, rng.integers(1, 200, 4)); t = Table2x2([[a, b], [c, d]]); o = t.oddsratio_confint(); r = t.riskratio_confint(); out["ratio"].append([a, b, c, d, f(t.oddsratio), *map(f, o), f(t.oddsratio_pvalue()), f(t.riskratio), *map(f, r), f(t.riskratio_pvalue())])
for _ in range(20):
    n = int(rng.integers(5, 300)); x = rng.normal(size=n); y = .4 * x + rng.normal(size=n); r = stats.pearsonr(x, y); ci = r.confidence_interval(); out["corr"].append([f(r[0]), n, f(r[1]), f(ci[0]), f(ci[1])])
for d in [.2, .5, .8, 1.5]:
    for n in [3, 5, 20, 64, 400]:
        for al in ["two-sided", "larger"]:
            t = 2 if al == "two-sided" else 1
            out["power"].append(["two-means", d, None, None, .05, n, t, f(TTestIndPower().power(d, n, .05, 1, alternative=al))]); out["power"].append(["one-mean", d, None, None, .05, n, t, one_mean(d, n, t)])
for a, b in [(.5, .35), (.1, .2), (.02, .05)]:
    h = 2 * np.arcsin(np.sqrt(a)) - 2 * np.arcsin(np.sqrt(b))
    for n in [20, 170, 900]: out["power"].append(["two-props", a, b, None, .05, n, 2, f(NormalIndPower().power(abs(h), n, .05, 1))])
for k in [3, 4, 7]:
    for e in [.1, .25, .6]:
        for n in [5, 20, 60]: out["power"].append(["anova", e, None, k, .05, n, 1, f(FTestAnovaPower().power(e, n * k, .05, k))])
for _ in range(25):
    p = np.round(rng.beta(.4, 2, int(rng.integers(1, 25))), 5); out["adjust"].append([p.tolist(), *[multipletests(p, method=m)[1].tolist() for m in ("bonferroni", "holm", "simes-hochberg", "fdr_bh")]])
for _ in range(25):
    k = int(rng.integers(2, 20)); se = rng.uniform(.05, .6, k); y = rng.normal(.3, rng.choice([0, .3]), k) + rng.normal(0, se); r = combine_effects(y, se ** 2, method_re="dl", use_t=True); r0 = combine_effects(y, se ** 2, method_re="dl")
    out["meta"].append([y.tolist(), se.tolist(), f(r0.mean_effect_fe), f(r0.sd_eff_w_fe), f(r0.mean_effect_re), f(r0.sd_eff_w_re), f(r0.q), f(r0.tau2), f(r.sd_eff_w_re_hksj)])
for _ in range(40):
    n = int(rng.integers(20, 300)); y = rng.integers(0, 2, n); y[:2] = [0, 1]; s = np.round(np.clip(.5 * y * rng.uniform(0, 1) + rng.uniform(0, .6, n), 0, 1), int(rng.integers(1, 5))); h = (s >= .5).astype(int)
    out["ml"].append([y.tolist(), s.tolist(), {"accuracy": f(sk.accuracy_score(y, h)), "precision": f(sk.precision_score(y, h, zero_division=np.nan)), "recall": f(sk.recall_score(y, h)), "f1": f(sk.f1_score(y, h)), "balanced": f(sk.balanced_accuracy_score(y, h)), "auc": f(sk.roc_auc_score(y, s)), "prauc": f(sk.average_precision_score(y, s)), "logloss": f(sk.log_loss(y, np.clip(s, 1e-15, 1 - 1e-15))), "brier": f(sk.brier_score_loss(y, s))}])
for _ in range(15):
    n = int(rng.integers(5, 200)); y = rng.normal(5, 2, n); p = y + rng.normal(.2, 1, n); out["reg"].append([y.tolist(), p.tolist(), {"mae": f(sk.mean_absolute_error(y, p)), "rmse": f(np.sqrt(sk.mean_squared_error(y, p))), "r2": f(sk.r2_score(y, p))}])
for _ in range(20):
    x = pd.Series(np.round(rng.gamma(2, 3, int(rng.integers(3, 400))) + rng.choice([0, 1e6]), 3)); q = x.quantile([.25, .5, .75]); out["summary"].append([x.tolist(), f(x.mean()), f(x.std()), *map(f, q), int(x.duplicated().sum())])
def clean(o):
    if isinstance(o, float): return None if np.isnan(o) else o
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    return [clean(v) for v in o] if isinstance(o, list) else o
out = clean(out); path = pathlib.Path(__file__).parents[1] / "fixtures" / "reference.json"
if "--check" in sys.argv:
    old = json.loads(path.read_text()); bad = 0; count = 0
    def cmp(a, b):
        global bad, count
        if isinstance(a, dict): [cmp(a[k], b[k]) for k in a]
        elif isinstance(a, list): [cmp(x, y) for x, y in zip(a, b, strict=True)]
        elif isinstance(a, float) or isinstance(b, float): count += 1; bad += not np.isclose(a, b, rtol=1e-8, atol=1e-12)
        else: bad += a != b
    cmp({k: v for k, v in out.items() if k != "versions"}, {k: v for k, v in old.items() if k != "versions"}); print(f"{count} stored reference numbers recomputed, {bad} differ"); sys.exit(bool(bad))
path.parent.mkdir(exist_ok=True); path.write_text(json.dumps(out)); print({k: len(v) for k, v in out.items()})
