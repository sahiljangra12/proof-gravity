# Scientific validation

**A. Engine.** `src/engine`, written from published formulas.

**B. Independent reference.** `validation/python/make_reference.py` computes the same cases with SciPy, statsmodels, scikit-learn and pandas. It shares no code with the engine. Tolerances were fixed first: relative 1e-8 for P-values, 1e-7 for quantiles and derived statistics, 1e-6 for power.

On the first comparison 835 of 843 tests agreed. The other 8 were settled with 40-digit arithmetic (mpmath):

- 4 F quantiles at p = 1e-12: the engine was right, SciPy 1.18 was off by up to 4 parts in 100,000. The reference now refines such quantiles.
- 4 power values: statsmodels returned no number. The reference now integrates them directly.

**C. Detection.** 800 generated sentences, half with an error that rounding cannot explain, labelled by SciPy. Result in `src/data/detection.json`: 400 of 400 errors flagged, 0 false alarms in 400. The sentences are cleaner than real papers and were written by the same team, so this is an upper bound on performance, not an estimate for published work.

**D. Release gate.** `.github/workflows/deploy.yml` deploys only if types, references, unit tests and browser tests pass.

**Not done.** No test on real papers. No comparison with R. No review by an outside statistician.
