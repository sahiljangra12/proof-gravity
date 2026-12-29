"""Builds a labelled set of synthetic sentences for measuring detection rates.
Labels come from SciPy interval arithmetic in this file, not from ProofGravity."""
import json, pathlib
import numpy as np
from scipy import stats
rng = np.random.default_rng(77012027)
def sf(kind, x, a, b):
    if kind == "t": return 2 * stats.t.sf(abs(x), a)
    if kind == "z": return 2 * stats.norm.sf(abs(x))
    if kind == "F": return stats.f.sf(x, a, b)
    if kind == "chi2": return stats.chi2.sf(x, a)
    if abs(x) >= 1: return 0.0
    return 2 * stats.t.sf(abs(x) * np.sqrt(a / (1 - x * x)), a)
T = ["The groups differed, {s}, {p}.", "There was an effect of condition ({s}, {p}).", "Scores were higher in the second wave; {s}, {p}, which we return to below.", "As Table 2 shows, {s}, {p}.", "We found {s}; {p}.", "This held after exclusions, {s}, {e}, {p}."]
rows = []
def num(x, d, lead): s = f"{x:.{d}f}"; return s.replace("0.", ".", 1) if (not lead and abs(x) < 1) else s
while len(rows) < 800:
    kind = str(rng.choice(["t", "F", "chi2", "r", "z"], p=[.35, .3, .15, .12, .08])); d = 3 if rng.random() < .15 else 2
    a = int(rng.integers(8, 400)); b = None; minus = rng.random() < .3
    if kind == "t": x = stats.t.rvs(a, random_state=rng) * rng.choice([1, 2, 3])
    elif kind == "z": x = rng.normal() * 2
    elif kind == "F": a, b = int(rng.integers(1, 6)), int(rng.integers(10, 300)); x = stats.f.rvs(a, b, random_state=rng) * rng.choice([1, 2, 4])
    elif kind == "chi2": a = int(rng.integers(1, 8)); x = stats.chi2.rvs(a, random_state=rng) * rng.choice([1, 2])
    else: x = float(np.clip(rng.normal(0, 2.5 / np.sqrt(a)), -.95, .95))
    x = round(float(x), d); h = .5 * 10 ** -d
    if abs(x) < h: continue
    lo, hi = sorted([sf(kind, abs(x) + h, a, b), sf(kind, max(0, abs(x) - h), a, b)]); true = sf(kind, x, a, b)
    err = len(rows) % 2 == 1; pd_ = int(rng.choice([2, 3])); style = str(rng.choice(["eq", "lt"], p=[.8, .2]))
    if style == "lt":
        cut = float(rng.choice([.05, .01, .001])); ok = lo < cut; label = not ok
        if label != err: continue
        ptxt = f"p < {num(cut, len(str(cut)) - 2, rng.random() < .5)}"
        one = sf(kind, x, a, b) / 2 < cut
    else:
        if true < .001: continue
        p = true
        if err: p = float(np.clip(true * rng.choice([.1, .3, .5, 1.6, 2.5, 6]) + rng.choice([0, .01, -.01]), .001, .99))
        p = round(p, pd_); ph = .5 * 10 ** -pd_
        if p <= 0: continue
        label = not (lo <= p + ph + 1e-12 and hi >= p - ph - 1e-12)
        if label != err: continue
        ptxt = f"p = {num(p, pd_, rng.random() < .4)}"; one = False
    sign = "\u2212" if x < 0 and minus else "-" if x < 0 else ""
    v = num(abs(x), d, kind != "r")
    s = {"t": f"t({a}) = {sign}{v}", "z": f"z = {sign}{v}", "F": f"F({a}, {b}) = {v}", "chi2": f"χ²({a}, N = {int(rng.integers(40, 900))}) = {v}" if rng.random() < .5 else f"χ2({a}) = {v}", "r": f"r({a}) = {sign}{v}"}[kind]
    rows.append({"text": str(rng.choice(T)).format(s=s, p=ptxt, e=str(rng.choice(["d = 0.31", "η2 = .04", "95% CI [0.10, 0.52]"]))), "kind": kind, "error": bool(label)})
path = pathlib.Path(__file__).parents[1] / "fixtures" / "corpus.json"; path.write_text(json.dumps(rows, ensure_ascii=False, indent=0)); print(len(rows), sum(r["error"] for r in rows)); print(*[r["text"] for r in rows[:6]], sep="\n")
