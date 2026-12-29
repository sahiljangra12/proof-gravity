"""Rounding, dataset and reference-list cases. Expected answers come from decimal arithmetic, pandas and the generator itself."""
import json, pathlib, io
from decimal import Decimal, ROUND_HALF_UP, ROUND_DOWN
import numpy as np, pandas as pd
rng = np.random.default_rng(4242); out = {"percent": [], "grim": [], "tables": [], "refs": []}
for i in range(120):
    n = int(rng.integers(3, 900)); k = int(rng.integers(0, n + 1)); d = int(rng.integers(0, 3)); q = Decimal(1).scaleb(-d); x = Decimal(100 * k) / Decimal(n)
    kind = i % 4
    p = x.quantize(q, ROUND_HALF_UP) if kind < 2 else x.quantize(q, ROUND_DOWN) if kind == 2 else (x + Decimal(int(rng.integers(3, 30))) * q).quantize(q, ROUND_HALF_UP)
    h = q / 2; ok = abs(x - p) <= h; off = abs(x - p) <= q
    out["percent"].append([str(k), str(n), str(p), "consistent" if ok else "potential" if off else "discrepancy"])
for _ in range(60):
    n = int(rng.integers(5, 95)); m = Decimal(int(rng.integers(100, 700))) / 100; h = Decimal("0.005")
    out["grim"].append([f"{m:.2f}", n, any(abs(Decimal(t) / n - m) <= h for t in range(0, 7 * n + 1))])
for _ in range(100):
    r, c = int(rng.integers(4, 60)), int(rng.integers(2, 6)); df = pd.DataFrame(rng.normal(0, 1, (r, c)).round(2), columns=[f"v{j}" for j in range(c)]); df = df.mask(rng.random((r, c)) < rng.choice([0, .1, .3])); cat = rng.choice(["a", "b, c", 'say "x"', "dé"], r); df["g"] = cat
    df = pd.concat([df, df.iloc[: int(rng.integers(0, 3))]], ignore_index=True); buf = io.StringIO(); df.to_csv(buf, index=False, na_rep=str(rng.choice(["", "NA"]))); cor = df.select_dtypes("number").corr()
    out["tables"].append({"csv": buf.getvalue(), "rows": len(df), "dup": int(df.duplicated().sum()), "miss": df.isna().sum().tolist(), "nunique": df.nunique().tolist(), "r01": None if len(df[["v0", "v1"]].dropna()) < 3 or np.isnan(cor.iloc[0, 1]) else float(cor.iloc[0, 1])})
S = ["Okafor", "Lindqvist", "Nakamura", "García", "O'Neill", "Müller", "Haddad", "Kowalski-Reed", "Varga", "Tanaka"]; G = ["Ada", "Bo", "Chidi", "Dana", "Emil", "Farah"]
W = "tidal light soil harbour memory signal river glass winter noise engine orchard sleep copper language market forest pattern".split(); J = ["Journal of Invented Studies", "Annals of Example Science", "Fictional Methods Review"]
for i in range(120):
    a = [(S[int(j)], G[int(rng.integers(6))]) for j in rng.choice(10, int(rng.integers(1, 5)), replace=False)]; t = " ".join(rng.choice(W, 6, replace=False)).capitalize(); t += "?" if i % 9 == 0 else ""; y = int(rng.integers(1965, 2027)); j = str(rng.choice(J)); v, s, p = int(rng.integers(1, 90)), int(rng.integers(1, 12)), int(rng.integers(1, 900)); e = p + int(rng.integers(2, 30)); doi = f"10.5555/inv.{y}.{i}"
    f = ["apa", "vancouver", "ieee", "bibtex", "ris"][i % 5]; ini = lambda g: g[0]
    if f == "apa": x = ", ".join(f"{s0}, {ini(g)}." for s0, g in a[:-1]) + (", & " if len(a) > 1 else "") + f"{a[-1][0]}, {ini(a[-1][1])}. ({y}). {t}{'' if t[-1]=='?' else '.'} {j}, {v}({s}), {p}–{e}. https://doi.org/{doi}"
    elif f == "vancouver": x = ", ".join(f"{s0} {ini(g)}" for s0, g in a) + f". {t}{'' if t[-1]=='?' else '.'} {j}. {y};{v}({s}):{p}-{e}. doi:{doi}"
    elif f == "ieee": x = " and ".join(f"{ini(g)}. {s0}" for s0, g in a) + f', "{t}," {j}, vol. {v}, no. {s}, pp. {p}–{e}, {y}.'; doi = None
    elif f == "bibtex": x = f"@article{{k{i},\n author = {{{' and '.join(f'{s0}, {g}' for s0, g in a)}}},\n title = {{{{{t}}}}},\n journal = \"{j}\",\n year = {y}, volume = {{{v}}}, number = {s},\n pages = {{{p}--{e}}},\n doi = {{https://doi.org/{doi}}}\n}}"
    else: x = "TY  - JOUR\n" + "\n".join(f"AU  - {s0}, {g}" for s0, g in a) + f"\nTI  - {t}\nJO  - {j}\nPY  - {y}\nVL  - {v}\nIS  - {s}\nSP  - {p}\nEP  - {e}\nDO  - {doi}\nER  - "
    out["refs"].append({"format": f, "text": x, "title": t, "surname": a[0][0], "n": len(a), "year": str(y), "volume": str(v), "issue": str(s), "first": str(p), "doi": doi})
p = pathlib.Path(__file__).parents[1] / "fixtures" / "cases.json"; p.write_text(json.dumps(out, ensure_ascii=False)); print({k: len(v) for k, v in out.items()})
